const express  = require('express');
const router   = express.Router();
const multer   = require('multer');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const Producto = require('../models/producto');
const Order    = require('../models/order');
const User     = require('../models/user');

// ─────────────────────────────────────────────────────────────────────────────
// CLOUDINARY CONFIG
// Configurar en .env:
//   CLOUDINARY_CLOUD_NAME=xxx
//   CLOUDINARY_API_KEY=xxx
//   CLOUDINARY_API_SECRET=xxx
// ─────────────────────────────────────────────────────────────────────────────
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => {
    return {
      folder: 'ventaropa',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      transformation: [{ width: 800, height: 800, crop: 'limit', quality: 'auto' }],
    };
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB por imagen
});

// ─────────────────────────────────────────────────────────────────────────────
// MIDDLEWARE: solo admin autenticado
// ─────────────────────────────────────────────────────────────────────────────
const isAdmin = (req, res, next) => {
  if (req.isAuthenticated() && req.user.role === 'admin') return next();
  // No revelar que esta ruta existe — simplemente 404
  res.status(404).send('Not found');
};

// Aplica isAdmin a todas las rutas de este router
router.use(isAdmin);

// ─────────────────────────────────────────────────────────────────────────────
// DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const [totalProductos, totalOrdenes, totalUsers, ultimasOrdenes, sinStock] = await Promise.all([
      Producto.countDocuments({ status: false }),
      Order.countDocuments(),
      User.countDocuments({ role: 'user' }),
      Order.find().sort({ createdAt: -1 }).limit(5),
      Producto.countDocuments({ stock: 0, status: false }),
    ]);

    res.render('admin/dashboard', {
      totalProductos,
      totalOrdenes,
      totalUsers,
      ultimasOrdenes,
      sinStock,
    });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// LISTADO DE PRODUCTOS (con búsqueda y filtro de categoría)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/productos', async (req, res, next) => {
  try {
    const { q, categoria, tipo, page = 1 } = req.query;
    const PER_PAGE = 20;
    const filtro   = {};

    if (q)         filtro.title     = new RegExp(q, 'i');
    if (categoria) filtro.categoria = categoria;
    if (tipo)      filtro.tipo      = tipo;

    const [productos, total, categorias] = await Promise.all([
      Producto.find(filtro)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PER_PAGE)
        .limit(PER_PAGE),
      Producto.countDocuments(filtro),
      Producto.distinct('categoria'),
    ]);

    res.render('admin/productos', {
      productos,
      categorias,
      total,
      pages:   Math.ceil(total / PER_PAGE),
      current: parseInt(page),
      filtros: { q, categoria, tipo },
    });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// NUEVO PRODUCTO — formulario
// ─────────────────────────────────────────────────────────────────────────────
router.get('/productos/nuevo', async (req, res) => {
  const categorias = await Producto.distinct('categoria');
  res.render('admin/producto-form', { producto: null, categorias });
});

// ─────────────────────────────────────────────────────────────────────────────
// NUEVO PRODUCTO — guardar
// ─────────────────────────────────────────────────────────────────────────────
router.post('/productos',
  upload.fields([
    { name: 'imagen1', maxCount: 1 },
    { name: 'imagen2', maxCount: 1 },
    { name: 'imagen3', maxCount: 1 },
  ]),
  async (req, res, next) => {
    try {
      const {
        title, description, price, oldprice,
        categoria, categoria_nueva,          // permite crear categoría al vuelo
        genero, talles, colores,
        stock, enstock, tipo, status,
      } = req.body;

      const categoriaFinal = (categoria_nueva || '').trim() || categoria;

      const producto = new Producto({
        title:       title.trim(),
        description: description || '',
        price:       parseFloat(price)    || 0,
        oldprice:    parseFloat(oldprice) || 0,
        categoria:   categoriaFinal.toLowerCase().trim(),
        genero:      genero || '',
        talles:      parseLista(talles),
        colores:     parseLista(colores),
        stock:       parseInt(stock) || 0,
        enstock:     enstock || 'En stock',
        tipo:        tipo    || 'normal',
        status:      status === 'true',
        image:    req.files?.imagen1?.[0]?.path || '',
        imagedos: req.files?.imagen2?.[0]?.path || '',
        imagetres:req.files?.imagen3?.[0]?.path || '',
      });

      await producto.save();
      req.flash('success_msg', `"${producto.title}" creado correctamente`);
      res.redirect('/gestion-privada/productos');
    } catch (err) { 
       console.error('❌ ERROR AL GUARDAR PRODUCTO:', err.message);
       next(err); 
}
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// EDITAR PRODUCTO — formulario
// ─────────────────────────────────────────────────────────────────────────────
router.get('/productos/:id/editar', async (req, res, next) => {
  try {
    const [producto, categorias] = await Promise.all([
      Producto.findById(req.params.id),
      Producto.distinct('categoria'),
    ]);
    if (!producto) return res.redirect('/gestion-privada/productos');
    res.render('admin/producto-form', { producto, categorias });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// EDITAR PRODUCTO — guardar
// ─────────────────────────────────────────────────────────────────────────────
router.put('/productos/:id',
  upload.fields([
    { name: 'imagen1', maxCount: 1 },
    { name: 'imagen2', maxCount: 1 },
    { name: 'imagen3', maxCount: 1 },
  ]),
  async (req, res, next) => {
    try {
      const producto = await Producto.findById(req.params.id);
      if (!producto) return res.redirect('/gestion-privada/productos');

      const {
        title, description, price, oldprice,
        categoria, categoria_nueva,
        genero, talles, colores,
        stock, enstock, tipo, status,
        // imágenes existentes (URL que ya tenía) para no pisar si no se sube nueva
        imagen1_actual, imagen2_actual, imagen3_actual,
      } = req.body;

      const categoriaFinal = (categoria_nueva || '').trim() || categoria;

      producto.title       = title.trim();
      producto.description = description || '';
      producto.price       = parseFloat(price)    || 0;
      producto.oldprice    = parseFloat(oldprice) || 0;
      producto.categoria   = categoriaFinal.toLowerCase().trim();
      producto.genero      = genero || '';
      producto.talles      = parseLista(talles);
      producto.colores     = parseLista(colores);
      producto.stock       = parseInt(stock) || 0;
      producto.enstock     = enstock || 'En stock';
      producto.tipo        = tipo    || 'normal';
      producto.status      = status === 'true';

      // Solo pisa la imagen si se subió una nueva
      if (req.files?.imagen1?.[0]) producto.image     = req.files.imagen1[0].path;
      else if (imagen1_actual !== undefined)            producto.image     = imagen1_actual;

      if (req.files?.imagen2?.[0]) producto.imagedos  = req.files.imagen2[0].path;
      else if (imagen2_actual !== undefined)            producto.imagedos  = imagen2_actual;

      if (req.files?.imagen3?.[0]) producto.imagetres = req.files.imagen3[0].path;
      else if (imagen3_actual !== undefined)            producto.imagetres = imagen3_actual;

      await producto.save();
      req.flash('success_msg', `"${producto.title}" actualizado`);
      res.redirect('/gestion-privada/productos');
    } catch (err) { next(err); }
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// ELIMINAR PRODUCTO
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/productos/:id', async (req, res, next) => {
  try {
    const producto = await Producto.findByIdAndDelete(req.params.id);
    // Eliminar imágenes de Cloudinary
    if (producto) {
      const publicIds = [producto.image, producto.imagedos, producto.imagetres]
        .filter(Boolean)
        .map(url => {
          const parts = url.split('/');
          const file  = parts[parts.length - 1];
          return `ventaropa/${file.split('.')[0]}`;
        });
      await Promise.allSettled(publicIds.map(id => cloudinary.uploader.destroy(id)));
    }
    req.flash('success_msg', 'Producto eliminado');
    res.redirect('/gestion-privada/productos');
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// TOGGLE STATUS (publicado / oculto) — AJAX
// ─────────────────────────────────────────────────────────────────────────────
router.patch('/productos/:id/toggle', async (req, res) => {
  try {
    const producto = await Producto.findById(req.params.id);
    if (!producto) return res.status(404).json({ ok: false });
    producto.status = !producto.status;
    await producto.save();
    res.json({ ok: true, status: producto.status });
  } catch (err) {
    res.status(500).json({ ok: false });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// ÓRDENES
// ─────────────────────────────────────────────────────────────────────────────
router.get('/ordenes', async (req, res, next) => {
  try {
    const { estado, page = 1 } = req.query;
    const PER_PAGE = 15;
    const filtro   = estado ? { estado } : {};

    const [ordenes, total] = await Promise.all([
      Order.find(filtro)
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * PER_PAGE)
        .limit(PER_PAGE),
      Order.countDocuments(filtro),
    ]);

    res.render('admin/ordenes', {
      ordenes,
      total,
      pages:   Math.ceil(total / PER_PAGE),
      current: parseInt(page),
      estadoFiltro: estado || '',
    });
  } catch (err) { next(err); }
});

// Cambiar estado de orden — AJAX
router.patch('/ordenes/:id/estado', async (req, res) => {
  try {
    const { estado } = req.body;
    const estados    = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado'];
    if (!estados.includes(estado)) return res.status(400).json({ ok: false });

    const orden = await Order.findByIdAndUpdate(
      req.params.id,
      { estado },
      { new: true },
    );
    res.json({ ok: true, estado: orden.estado });
  } catch (err) {
    res.status(500).json({ ok: false });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────
// Convierte "S, M, L" o ["S","M"] en array limpio
function parseLista(valor) {
  if (!valor) return [];
  if (Array.isArray(valor)) return valor.map(v => v.trim()).filter(Boolean);
  return valor.split(',').map(v => v.trim()).filter(Boolean);
}

module.exports = router;