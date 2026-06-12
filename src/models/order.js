/**
 * models/order.js
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

const orderSchema = new Schema(
  {
    // Usuario que hizo el pedido (puede ser null si no está registrado)
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },

    // Snapshot del carrito al momento de la compra
    cart: { type: Object, required: true },
    totalcart: { type: Number, required: true },

    // Datos de envío
    name:      { type: String, required: true },
    surname:   { type: String, default: '' },
    email:     { type: String, required: true },
    address:   { type: String, default: '' },
    localidad: { type: String, default: '' },
    piso:      { type: String, default: '' },
    number:    { type: String, default: '' },   // teléfono
    nota:      { type: String, default: '' },

    // Estado del pedido
    estado: {
      type: String,
      enum: ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado'],
      default: 'pendiente',
    },

    // Medio de pago usado
    medioPago: {
      type: String,
      enum: ['mercadopago', 'paypal', 'transferencia', 'efectivo', ''],
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);