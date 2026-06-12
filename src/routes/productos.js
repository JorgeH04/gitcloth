const express  = require('express');
const router   = express.Router();
const Producto = require('../models/producto');
const Cart     = require('../models/cart');

const PER_PAGE = 12;

// ── MAPA slug → categoria en DB ───────────────────────────────────────────────
// Ampliar según las categorías que cargues en MongoDB
const SLUG_A_CATEGORIA = {
  // Mujer
  'remeras':            'remeras',
  'pantalones':         'pantalones',
  'vestidos':           'vestidos',
  'buzos':              'buzos',
  'camperas':           'camperas',
  'faldas':             'faldas',
  'shorts':             'shorts',
  'trajes-de-bano':     'trajes-de-bano',
  'ropa-interior':      'ropa-interior',
  // Hombre
  'remeras-hombre':     'remeras-hombre',
  'pantalones-hombre':  'pantalones-hombre',
  'buzos-hombre':       'buzos-hombre',
  'camperas-hombre':    'camperas-hombre',
  'bermudas':           'bermudas',
  // Genérico / especiales
  'ofertas':            'oferta',    // filtra por tipo, ver abajo
  'novedades':          'novedad',
  'accesorios':         'accesorios',
};

// Slugs que filtran por el campo `tipo` en vez de `categoria`
const SLUG_POR_TIPO = new Set(['ofertas', 'novedades']);

const getCart = (session) => new Cart(session.cart || { items: {} });

// ── LISTADO POR CATEGORÍA ─────────────────────────────────────────────────────
// GET /categoria/:slug/:page
router.get('/categoria/:slug/:page', async (req, res, next) => {
  const { slug } = req.params;
  const page     = Math.max(1, parseInt(req.params.page) || 1);
  const valor    = SLUG_A_CATEGORIA[slug];

  if (!valor) return next(); // slug desconocido → 404 del error handler

  try {
    const cart = getCart(req.session);

    // Construye el filtro según si es tipo o categoría
    const filtro = SLUG_POR_TIPO.has(slug)
      ? { tipo: valor,     status: false }
      : { categoria: valor, status: false };

    // Filtros extra opcionales via query string: ?genero=mujer&talle=M
    if (req.query.genero) filtro.genero = req.query.genero;
    if (req.query.talle)  filtro.talles = req.query.talle;

    const [total, productos] = await Promise.all([
      Producto.countDocuments(filtro),
      Producto.find(filtro)
        .sort({ _id: -1 })
        .skip((page - 1) * PER_PAGE)
        .limit(PER_PAGE),
    ]);

    // Petición AJAX → devuelve JSON para carga sin reload
    if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
      return res.json({
        ok: true,
        productos,
        pages:   Math.ceil(total / PER_PAGE),
        current: page,
      });
    }

    res.render('productos/listado', {
      productos,
      slug,
      categoria:  valor,
      current:    page,
      pages:      Math.ceil(total / PER_PAGE),
      products:   cart.generateArray(),
      totalPrice: cart.totalPrice,
    });
  } catch (err) {
    next(err);
  }
});

// ── DETALLE DE PRODUCTO ───────────────────────────────────────────────────────
// GET /producto/:id
router.get('/producto/:id', async (req, res, next) => {
  try {
    const cart     = getCart(req.session);
    const producto = await Producto.findById(req.params.id);
    if (!producto) return res.status(404).render('404', { products: [], totalPrice: 0 });

    // Productos relacionados (misma categoría, distinto id, máx 4)
    const relacionados = await Producto
      .find({ categoria: producto.categoria, _id: { $ne: producto._id }, status: false })
      .sort({ _id: -1 })
      .limit(4);

    res.render('productos/detalle', {
      producto,
      relacionados,
      products:   cart.generateArray(),
      totalPrice: cart.totalPrice,
    });
  } catch (err) {
    next(err);
  }
});

// ── AGREGAR AL CARRO (AJAX) ───────────────────────────────────────────────────
// POST /api/cart/add/:id
// Body opcional: { talle, color } para guardarlos con el ítem
router.post('/api/cart/add/:id', async (req, res) => {
  try {
    const producto = await Producto.findById(req.params.id);
    if (!producto) {
      return res.status(404).json({ ok: false, message: 'Producto no encontrado' });
    }

    const cart = getCart(req.session);

    // Clave única por producto + variante (talle/color)
    const talle  = req.body.talle  || '';
    const color  = req.body.color  || '';
    const itemId = talle || color
      ? `${producto.id}_${talle}_${color}`
      : producto.id;

    cart.add(
      { ...producto.toObject(), talle, color }, // adjunta la variante al item
      itemId,
    );
    req.session.cart = cart;

    res.json({
      ok: true,
      totalQty:   cart.totalQty,
      totalPrice: cart.totalPrice,
      producto: {
        title: producto.title,
        price: producto.price,
        image: producto.image,
        talle,
        color,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Error al agregar al carro' });
  }
});

// ── ELIMINAR DEL CARRO (AJAX) ─────────────────────────────────────────────────
// DELETE /api/cart/remove/:id
router.delete('/api/cart/remove/:id', (req, res) => {
  try {
    const cart = getCart(req.session);
    cart.removeItem(req.params.id);
    req.session.cart = cart;

    res.json({
      ok: true,
      totalQty:   cart.totalQty,
      totalPrice: cart.totalPrice,
    });
  } catch (err) {
    res.status(500).json({ ok: false, message: 'Error al eliminar del carro' });
  }
});

// ── SUMAR / RESTAR CANTIDAD (AJAX) ───────────────────────────────────────────
// PATCH /api/cart/sumar/:id
// PATCH /api/cart/restar/:id
router.patch('/api/cart/sumar/:id', (req, res) => {
  try {
    const cart = getCart(req.session);
    cart.sumar(req.params.id);
    req.session.cart = cart;
    const item = cart.items[req.params.id];
    res.json({ ok: true, qty: item?.qty || 0, price: item?.price || 0, totalQty: cart.totalQty, totalPrice: cart.totalPrice });
  } catch (err) {
    res.status(500).json({ ok: false });
  }
});

router.patch('/api/cart/restar/:id', (req, res) => {
  try {
    const cart = getCart(req.session);
    cart.reduceByOne(req.params.id);
    req.session.cart = cart;
    const item = cart.items[req.params.id];
    res.json({ ok: true, qty: item?.qty || 0, price: item?.price || 0, totalQty: cart.totalQty, totalPrice: cart.totalPrice });
  } catch (err) {
    res.status(500).json({ ok: false });
  }
});

// ── LIKE / UNLIKE (AJAX) ──────────────────────────────────────────────────────
// POST /api/producto/:id/like
router.post('/api/producto/:id/like', async (req, res) => {
  try {
    const producto = await Producto.findById(req.params.id);
    if (!producto) return res.status(404).json({ ok: false });

    producto.like = !producto.like;
    await producto.save();

    res.json({ ok: true, like: producto.like });
  } catch (err) {
    res.status(500).json({ ok: false });
  }
});

module.exports = router;