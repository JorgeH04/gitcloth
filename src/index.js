if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}  
 
const { format } = require('timeago.js');
const express = require('express');
const path = require('path');
const methodOverride = require('method-override');
const session = require('express-session');
const flash = require('connect-flash');  
const passport = require('passport');
const mongoose = require('mongoose');
const engine = require('ejs-mate');
const MongoStore = require('connect-mongo').default;
const middleware = require('./config/middleware');


const app = express();
require('./database');
require('./config/passport');

// ── SETTINGS ──────────────────────────────────────────────────────────────────
app.set('port', process.env.PORT || 3000);
app.set('views', path.join(__dirname, 'views'));
app.engine('ejs', engine);
app.set('view engine', 'ejs');

// ── MIDDLEWARES ───────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'views')));
app.use(express.json());                          // ← necesario para recibir JSON del fetch
app.use(express.urlencoded({ extended: false }));
app.use(methodOverride('_method'));

app.use(session({
  secret: process.env.SESSION_SECRET || 'secret',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI
  }),
  cookie: { maxAge: 180 * 60 * 1000 },
}));


app.use(passport.initialize());
app.use(passport.session());
app.use(flash());
app.use(middleware.setFlash);

// Variables globales de vista
app.use((req, res, next) => {
  app.locals.format = format;
  res.locals.session     = req.session;
  res.locals.user        = req.user || null;
  res.locals.success_msg = req.flash('success_msg');
  res.locals.error_msg   = req.flash('error_msg');
  res.locals.error       = req.flash('error');
  next();
});

// ── RUTAS ─────────────────────────────────────────────────────────────────────
app.use(require('./routes'));           // index.js: home, contacto, liked, email
app.use(require('./routes/users'));     // login, registro, logout, perfil
app.use(require('./routes/productos')); // ← reemplaza los 22 archivos de rutas
app.use(require('./routes/cart'));      // shopcart, prepagar, etc.
app.use('/gestion-privada', require('./routes/admin'));

// ── ERROR HANDLER ─────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {     
  console.error(err.stack);
  res.status(500).render('error', { message: 'Algo salió mal' });
}); 

// ── SERVIDOR ──────────────────────────────────────────────────────────────────
app.listen(app.get('port'), () => {
  console.log(`Servidor corriendo en puerto ${app.get('port')}`);
});
 