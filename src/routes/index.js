const express = require('express');
const router  = express.Router();
const nodemailer = require('nodemailer');
const Producto   = require('../models/producto');
const Cart       = require('../models/cart');

const getCart = (session) => new Cart(session.cart || { items: {} });

// ── HOME ──────────────────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const cart = getCart(req.session);

    const [ofertas, destacados, novedades] = await Promise.all([
      Producto.find({ tipo: 'oferta',    status: false }).sort({ _id: -1 }).limit(8),
      Producto.find({ tipo: 'destacado', status: false }).sort({ _id: -1 }).limit(8),
      Producto.find({ tipo: 'novedad',   status: false }).sort({ _id: -1 }).limit(4),
    ]);

    res.render('index', {
      ofertas,
      destacados,
      novedades,
      products:   cart.generateArray(),
      totalPrice: cart.totalPrice,
    });
  } catch (err) {
    next(err);
  }
});

// ── ABOUT ─────────────────────────────────────────────────────────────────────
router.get('/about', (req, res) => {
  const cart = getCart(req.session);
  res.render('about', { products: cart.generateArray(), totalPrice: cart.totalPrice });
});

// ── CONTACTO ──────────────────────────────────────────────────────────────────
router.get('/contacto', (req, res) => {
  const cart = getCart(req.session);
  res.render('contacto', { products: cart.generateArray(), totalPrice: cart.totalPrice });
});




// ── ENVÍO DE EMAIL ────────────────────────────────────────────────────────────
router.post('/email', async (req, res) => {
  const { name, email, asunto, message } = req.body;

  const contentHTML = `
    <h2>Nuevo contacto desde Ventaropa</h2>
    <ul>
      <li><strong>Nombre:</strong> ${name}</li>
      <li><strong>Email:</strong> ${email}</li>
      <li><strong>Asunto:</strong> ${asunto}</li>
    </ul>
    <p>${message}</p>
  `;

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from:    process.env.EMAIL_USER,
      to:      process.env.EMAIL_DEST,
      subject: `[Ventaropa] Contacto: ${asunto}`,
      html:    contentHTML,
    });

    req.flash('success_msg', 'Mensaje enviado correctamente');
  } catch (err) {
    console.error('Error al enviar email:', err);
    req.flash('error_msg', 'Error al enviar el mensaje, intentá de nuevo');
  }

  res.redirect('/contacto');
});

// ── FAVORITOS ─────────────────────────────────────────────────────────────────
router.get('/favoritos', async (req, res, next) => {
  try {
    const cart      = getCart(req.session);
    const favoritos = await Producto.find({ like: true, status: false }).sort({ categoria: 1 });

    res.render('liked', {
      favoritos,
      products:   cart.generateArray(),
      totalPrice: cart.totalPrice,
    });
  } catch (err) {
    next(err);
  }
});

// ── BUSCADOR ──────────────────────────────────────────────────────────────────
// GET /buscar?q=texto
// Devuelve resultados parciales via AJAX (JSON) o página completa
router.get('/buscar', async (req, res, next) => {
  try {
    const q    = (req.query.q || '').trim();
    const ajax = req.headers['x-requested-with'] === 'XMLHttpRequest';

    if (!q) {
      return ajax
        ? res.json({ ok: true, productos: [] })
        : res.redirect('/');
    }

    const regex    = new RegExp(q, 'i');
    const productos = await Producto
      .find({
        status: false,
        $or: [{ title: regex }, { description: regex }, { categoria: regex }],
      })
      .sort({ _id: -1 })
      .limit(20);

    if (ajax) {
      return res.json({ ok: true, productos });
    }

    const cart = getCart(req.session);
    res.render('buscar', {
      productos,
      query:      q,
      products:   cart.generateArray(),
      totalPrice: cart.totalPrice,
    });
  } catch (err) {
    next(err);
  }
});


// ── BÚSQUEDA EN TIEMPO REAL ──────────────────────────────────────────────────
// GET /api/buscar?q=remera  →  { productos: [...] }
router.get('/api/buscar', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (q.length < 2) return res.json({ productos: [] });

    const productos = await Producto.find({
      status: false,  // solo visibles
      title: { $regex: q, $options: 'i' },
    })
    .select('title price image categoria tipo')
    .limit(20)
    .sort({ tipo: -1 }); // destacados primero

    res.json({ productos });
  } catch (err) {
    res.status(500).json({ productos: [] });
  }
});

// ── PÁGINA DE BÚSQUEDA COMPLETA ───────────────────────────────────────────────
// GET /buscar?q=remera
router.get('/buscar', async (req, res, next) => {
  try {
    const q    = (req.query.q || '').trim();
    const cart = getCart(req.session);

    const productos = q.length >= 2
      ? await Producto.find({
          status: false,
          title:  { $regex: q, $options: 'i' },
        }).limit(48)
      : [];

    res.render('buscar', {
      productos,
      q,
      products:   cart.generateArray(),
      totalPrice: cart.totalPrice,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;