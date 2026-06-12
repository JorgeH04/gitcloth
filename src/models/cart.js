/**
 * models/cart.js
 * Clase auxiliar (NO es un schema de Mongoose).
 * Maneja la lógica del carrito en la sesión del servidor.
 */

function Cart(oldCart) {
  this.items     = oldCart.items || {};
  this.totalQty  = oldCart.totalQty || 0;
  this.totalPrice = oldCart.totalPrice || 0;
}

// Agregar producto (o sumar cantidad si ya existe)
Cart.prototype.add = function (item, id) {
  let storedItem = this.items[id];

  if (!storedItem) {
    storedItem = this.items[id] = {
      item,
      qty: 0,
      price: 0,
    };
  }

  storedItem.qty++;
  storedItem.price = storedItem.item.price * storedItem.qty;
  this.totalQty++;
  this.totalPrice += storedItem.item.price;
};

// Restar una unidad
Cart.prototype.reduceByOne = function (id) {
  if (!this.items[id]) return;

  this.items[id].qty--;
  this.items[id].price -= this.items[id].item.price;
  this.totalQty--;
  this.totalPrice -= this.items[id].item.price;

  if (this.items[id].qty <= 0) {
    delete this.items[id];
  }
};

// Sumar una unidad
Cart.prototype.sumar = function (id) {
  if (!this.items[id]) return;
  this.add(this.items[id].item, id);
};

// Eliminar ítem completo
Cart.prototype.removeItem = function (id) {
  if (!this.items[id]) return;

  this.totalQty   -= this.items[id].qty;
  this.totalPrice -= this.items[id].price;
  delete this.items[id];
};

// Genera un array para iterar en las vistas
Cart.prototype.generateArray = function () {
  return Object.keys(this.items).map((key) => ({
    ...this.items[key],
    id: key,
  }));
};

module.exports = Cart;