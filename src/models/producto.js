/**
 * models/producto.js
 * Schema de Mongoose — productos de ropa.
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

const productoSchema = new Schema(
  {
    title:       { type: String, required: true, trim: true },
    description: { type: String, default: '' },

    // Imágenes (URL de Cloudinary u otro CDN)
    image:       { type: String, default: '' },
    imagedos:    { type: String, default: '' },
    imagetres:   { type: String, default: '' },

    // Precios
    price:       { type: Number, required: true, min: 0 },
    oldprice:    { type: Number, default: 0 },       // precio tachado

    // Clasificación
    categoria:   { type: String, required: true, index: true },
    // ej: 'remeras', 'pantalones', 'vestidos', 'accesorios', etc.

    genero:      {
      type: String,
      enum: ['mujer', 'hombre', 'unisex', ''],
      default: '',
    },

    // Talles disponibles (array de strings: ['XS','S','M','L','XL'])
    talles:      { type: [String], default: [] },

    // Colores disponibles
    colores:     { type: [String], default: [] },

    // Stock
    stock:       { type: Number, default: 0 },
    enstock:     { type: String, default: 'En stock' },  // texto para la vista

    // Tipo: para diferenciar ofertas, destacados, novedades en el home
    tipo:        {
      type: String,
      enum: ['normal', 'oferta', 'destacado', 'novedad'],
      default: 'normal',
    },

    // Soft-delete / ocultar sin borrar
    status:      { type: Boolean, default: false },  // true = oculto

    // Favoritos
    like:        { type: Boolean, default: false },
  },
  {
    timestamps: true,  // crea createdAt y updatedAt automáticamente
  }
);

module.exports = mongoose.model('Producto', productoSchema);