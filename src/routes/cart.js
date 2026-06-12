const express  = require('express');
const router   = express.Router();
const Cart     = require('../models/cart');
const Order    = require('../models/order');

const getCart = (session) => new Cart(session.cart || { items: {} });

// ── MIDDLEWARE: solo usuarios autenticados para checkout ──────────────────────
const isAuth = (req, res, next) => {
  if (req.isAuthenticated()) return next();
  req.flash('error_msg', 'Tenés que iniciar sesión para continuar');
  req.session.returnTo = req.originalUrl;
  res.redirect('/users/signin');
};

// ── VER CARRITO ───────────────────────────────────────────────────────────────
// GET /carrito
router.get('/carrito', (req, res) => {
  const cart = getCart(req.session);
  res.render('cart/shopcart', {
    products:   cart.generateArray(),
    totalPrice: cart.totalPrice,
    totalQty:   cart.totalQty,
  });
});

// ── SUMAR CANTIDAD (link clásico sin AJAX) ────────────────────────────────────
// GET /carrito/sumar/:id
router.get('/carrito/sumar/:id', (req, res) => {
  const cart = getCart(req.session);
  cart.sumar(req.params.id);
  req.session.cart = cart;
  res.redirect('/carrito');
});

// ── RESTAR CANTIDAD (link clásico sin AJAX) ───────────────────────────────────
// GET /carrito/restar/:id
router.get('/carrito/restar/:id', (req, res) => {
  const cart = getCart(req.session);
  cart.reduceByOne(req.params.id);
  req.session.cart = cart;
  res.redirect('/carrito');
});

// ── VACIAR CARRITO ────────────────────────────────────────────────────────────
// GET /carrito/vaciar
router.get('/carrito/vaciar', (req, res) => {
  req.session.cart = null;
  res.redirect('/carrito');
});

// ── CHECKOUT: formulario ──────────────────────────────────────────────────────
// GET /checkout
router.get('/checkout', isAuth, (req, res) => {
  const cart = getCart(req.session);

  if (!cart.totalQty) {
    req.flash('error_msg', 'Tu carrito está vacío');
    return res.redirect('/carrito');
  }

  res.render('cart/checkout', {
    products:   cart.generateArray(),
    totalPrice: cart.totalPrice,
    totalQty:   cart.totalQty,
  });
});

// ── CHECKOUT: confirmar orden ─────────────────────────────────────────────────
// POST /checkout
router.post('/checkout', isAuth, async (req, res, next) => {
  const cart = getCart(req.session);

  if (!cart.totalQty) {
    req.flash('error_msg', 'Tu carrito está vacío');
    return res.redirect('/carrito');
  }

  const {
    name, surname, email,
    address, localidad, number,
    medioPago, nota,
  } = req.body;

  try {
    const orden = new Order({
      user:      req.user._id,
      cart:      cart,
      totalcart: cart.totalPrice,
      name:      name.trim(),
      surname:   (surname || '').trim(),
      email:     email.trim(),
      address:   (address  || '').trim(),
      localidad: (localidad || '').trim(),
      number:    (number   || '').trim(),
      medioPago: medioPago || '',
      nota:      (nota     || '').trim(),
      estado:    'pendiente',
    });

    await orden.save();

    // Limpiar carrito tras confirmar
    req.session.cart = null;

    req.flash('success_msg', '¡Pedido recibido! Te contactaremos a la brevedad.');
    res.redirect(`/checkout/confirmacion/${orden._id}`);
  } catch (err) {
    next(err);
  }
});

// ── CONFIRMACIÓN ──────────────────────────────────────────────────────────────
// GET /checkout/confirmacion/:id
router.get('/checkout/confirmacion/:id', isAuth, async (req, res, next) => {
  try {
    const orden = await Order.findOne({
      _id:  req.params.id,
      user: req.user._id,   // solo el dueño puede verla
    });

    if (!orden) return res.redirect('/');

    const cart = getCart(req.session);
    res.render('cart/confirmacion', {
      orden,
      products:   cart.generateArray(),
      totalPrice: cart.totalPrice,
    });
  } catch (err) {
    next(err);
  }
});

// ── MIS ÓRDENES (perfil del usuario) ─────────────────────────────────────────
// GET /mis-ordenes
router.get('/mis-ordenes', isAuth, async (req, res, next) => {
  try {
    const cart   = getCart(req.session);
    const ordenes = await Order
      .find({ user: req.user._id })
      .sort({ createdAt: -1 });

    res.render('cart/mis-ordenes', {
      ordenes,
      products:   cart.generateArray(),
      totalPrice: cart.totalPrice,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;