const express  = require('express');
const router   = express.Router();
const passport = require('passport');
const bcrypt   = require('bcryptjs');
const User     = require('../models/user');
const Cart     = require('../models/cart');

const getCart = (session) => new Cart(session.cart || { items: {} });

// ── MIDDLEWARE: solo usuarios autenticados ────────────────────────────────────
const isAuth = (req, res, next) => {
  if (req.isAuthenticated()) return next();
  req.flash('error_msg', 'Tenés que iniciar sesión');
  res.redirect('/users/signin');
};

// ── SIGN IN ───────────────────────────────────────────────────────────────────
router.get('/users/signin', (req, res) => {
  if (req.isAuthenticated()) return res.redirect('/');
  const cart = getCart(req.session);
  res.render('users/signin', { products: cart.generateArray(), totalPrice: cart.totalPrice });
});

router.post('/users/signin',
  passport.authenticate('local', {
    failureRedirect: '/users/signin',
    failureFlash:    true,           // usa el mensaje de passport.js ("Not User found." etc.)
  }),
  (req, res) => {
    // Redirige a la URL de origen si venía de algún lado protegido
    const returnTo = req.session.returnTo || '/';
    delete req.session.returnTo;
    res.redirect(returnTo);
  },
);

// ── SIGN UP ───────────────────────────────────────────────────────────────────
router.get('/users/signup', (req, res) => {
  if (req.isAuthenticated()) return res.redirect('/');
  const cart = getCart(req.session);
  res.render('users/signup', { products: cart.generateArray(), totalPrice: cart.totalPrice });
});

router.post('/users/signup', async (req, res) => {
  const { name, email, password, confirm_password } = req.body;
  const cart = getCart(req.session);
  const viewData = { products: cart.generateArray(), totalPrice: cart.totalPrice };

  // Validaciones básicas del servidor (además del cliente)
  if (!name || !email || !password) {
    req.flash('error_msg', 'Completá todos los campos');
    return res.render('users/signup', viewData);
  }
  if (password !== confirm_password) {
    req.flash('error_msg', 'Las contraseñas no coinciden');
    return res.render('users/signup', viewData);
  }
  if (password.length < 6) {
    req.flash('error_msg', 'La contraseña debe tener al menos 6 caracteres');
    return res.render('users/signup', viewData);
  }

  try {
    const existe = await User.findOne({ email: email.toLowerCase().trim() });
    if (existe) {
      req.flash('error_msg', 'Ya existe una cuenta con ese email');
      return res.render('users/signup', viewData);
    }

    // El hash lo maneja el pre-save hook del modelo
    const nuevoUser = new User({ name: name.trim(), email, password });
    await nuevoUser.save();

    req.flash('success_msg', '¡Cuenta creada! Ya podés iniciar sesión');
    res.redirect('/users/signin');
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Error al crear la cuenta, intentá de nuevo');
    res.render('users/signup', viewData);
  }
});

// ── LOGOUT ────────────────────────────────────────────────────────────────────
router.get('/users/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    req.session.cart = null; // limpia el carro de la sesión
    req.flash('success_msg', 'Sesión cerrada correctamente');
    res.redirect('/');
  });
});

// ── PERFIL ────────────────────────────────────────────────────────────────────
// En routes/users.js — reemplazá la ruta GET /perfil existente por esta:

router.get('/perfil', isAuth, async (req, res, next) => {
  try {
    const cart = getCart(req.session);
    const Order = require('../models/order');

    // Trae las últimas 5 órdenes del usuario
    const ultimasOrdenes = await Order
      .find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(5);

    // Calcula estadísticas del usuario
    const todasLasOrdenes = await Order.find({ user: req.user._id });

    const stats = todasLasOrdenes.reduce((acc, o) => {
      acc.totalOrdenes++;
      acc.totalGastado += o.totalcart || 0;
      const items = o.cart && o.cart.items ? Object.values(o.cart.items) : [];
      acc.totalArticulos += items.reduce((s, i) => s + i.qty, 0);
      return acc;
    }, { totalOrdenes: 0, totalGastado: 0, totalArticulos: 0 });

    res.render('users/perfil', {
      products:      cart.generateArray(),
      totalPrice:    cart.totalPrice,
      ultimasOrdenes,
      stats,
    });
  } catch (err) {
    next(err);
  }
});


// ── CAMBIAR CONTRASEÑA ────────────────────────────────────────────────────────
router.post('/perfil/cambiar-password', isAuth, async (req, res) => {
  const { password_actual, password_nuevo, confirm_nuevo } = req.body;

  if (password_nuevo !== confirm_nuevo) {
    req.flash('error_msg', 'Las contraseñas nuevas no coinciden');
    return res.redirect('/perfil');
  }
  if (password_nuevo.length < 6) {
    req.flash('error_msg', 'La contraseña debe tener al menos 6 caracteres');
    return res.redirect('/perfil');
  }

  try {
    const user  = await User.findById(req.user._id);
    const match = await user.matchPassword(password_actual);
    if (!match) {
      req.flash('error_msg', 'La contraseña actual es incorrecta');
      return res.redirect('/perfil');
    }

    user.password = password_nuevo; // el pre-save hook hashea automático
    await user.save();

    req.flash('success_msg', 'Contraseña actualizada correctamente');
    res.redirect('/perfil');
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Error al actualizar la contraseña');
    res.redirect('/perfil');
  }
});

// ── API: datos del usuario autenticado (para JS del cliente) ──────────────────
// GET /api/me  →  { ok, user: { name, email, role } }  o  { ok: false }
router.get('/api/me', (req, res) => {
  if (!req.isAuthenticated()) return res.json({ ok: false });
  const { name, email, role } = req.user;
  res.json({ ok: true, user: { name, email, role } });
});

module.exports = router;