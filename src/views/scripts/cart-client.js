/**
 * cart-client.js
 * Maneja todas las interacciones del carrito sin recargar la página.
 * Incluye: agregar, eliminar, like/unlike, toast de feedback.
 * 
 * Colocalo en: views/scripts/cart-client.js
 * Importá en _footer.ejs: <script src="/scripts/cart-client.js"></script>
 */

// ── TOAST ─────────────────────────────────────────────────────────────────────
function mostrarToast(mensaje, tipo = 'success') {
  // Usamos el sistema de toast que ya tiene el template del sitio,
  // o creamos uno simple si no existe.
  const colores = {
    success: '#4caf50',
    error:   '#e53935',
    info:    '#1976d2',
  };

  const toast = document.createElement('div');
  toast.textContent = mensaje;
  toast.style.cssText = `
    position: fixed;
    bottom: 90px;
    right: 20px;
    background: ${colores[tipo] || colores.success};
    color: #fff;
    padding: 12px 20px;
    border-radius: 6px;
    font-size: 14px;
    font-family: 'Open Sans', sans-serif;
    z-index: 9999;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    opacity: 0;
    transform: translateY(10px);
    transition: opacity 0.3s, transform 0.3s;
  `;
  document.body.appendChild(toast);

  // Animación de entrada
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  });

  // Auto-cierre
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ── ACTUALIZAR CONTADOR DEL HEADER ───────────────────────────────────────────
function actualizarContador(totalQty) {
  // Actualiza todos los badges de cantidad del header
  document.querySelectorAll('.total-item-round').forEach(el => {
    el.textContent = totalQty;
  });
}

// ── AGREGAR AL CARRO ──────────────────────────────────────────────────────────
async function agregarAlCarro(productoId, boton) {
  // Feedback visual inmediato en el botón
  const textoOriginal = boton.textContent;
  boton.disabled = true;
  boton.textContent = 'Agregando...';

  try {
    const res = await fetch(`/api/cart/add/${productoId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    const data = await res.json();

    if (data.ok) {
      actualizarContador(data.totalQty);
      mostrarToast(`✓ ${data.producto.title} agregado al carro`);

      // Animación del botón
      boton.textContent = '¡Agregado!';
      boton.style.background = '#4caf50';
      setTimeout(() => {
        boton.textContent = textoOriginal;
        boton.style.background = '';
        boton.disabled = false;
      }, 1500);
    } else {
      mostrarToast(data.message || 'Error al agregar', 'error');
      boton.textContent = textoOriginal;
      boton.disabled = false;
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
    boton.textContent = textoOriginal;
    boton.disabled = false;
  }
}

// ── ELIMINAR DEL CARRO ────────────────────────────────────────────────────────
async function eliminarDelCarro(productoId, elementoDOM) {
  try {
    const res = await fetch(`/api/cart/remove/${productoId}`, {
      method: 'DELETE',
    });

    const data = await res.json();

    if (data.ok) {
      // Anima la salida del elemento
      elementoDOM.style.transition = 'opacity 0.3s, transform 0.3s';
      elementoDOM.style.opacity = '0';
      elementoDOM.style.transform = 'translateX(20px)';
      setTimeout(() => elementoDOM.remove(), 300);

      actualizarContador(data.totalQty);
      mostrarToast('Producto eliminado del carro', 'info');
    }
  } catch (err) {
    mostrarToast('Error al eliminar', 'error');
  }
}

// ── LIKE / UNLIKE ─────────────────────────────────────────────────────────────
async function toggleLike(productoId, iconoEl) {
  try {
    const res = await fetch(`/api/producto/${productoId}/like`, {
      method: 'POST',
    });

    const data = await res.json();

    if (data.ok) {
      // Alterna la clase del ícono de corazón
      iconoEl.classList.toggle('fas', data.like);
      iconoEl.classList.toggle('far', !data.like);
      mostrarToast(data.like ? '❤️ Agregado a favoritos' : 'Quitado de favoritos', 'info');
    }
  } catch (err) {
    mostrarToast('Error', 'error');
  }
}

// ── EVENT DELEGATION ──────────────────────────────────────────────────────────
// Un solo listener en el documento — funciona para elementos dinámicos también
document.addEventListener('click', function (e) {

  // Botón "Agregar al carro"
  const botonCarro = e.target.closest('[data-add-to-cart]');
  if (botonCarro) {
    e.preventDefault();
    const id = botonCarro.dataset.addToCart;
    agregarAlCarro(id, botonCarro);
    return;
  }

  // Botón "Eliminar del carro"
  const botonEliminar = e.target.closest('[data-remove-from-cart]');
  if (botonEliminar) {
    e.preventDefault();
    const id = botonEliminar.dataset.removeFromCart;
    const tarjeta = botonEliminar.closest('.card-mini-product');
    eliminarDelCarro(id, tarjeta || botonEliminar.parentElement);
    return;
  }

  // Botón "Like"
  const botonLike = e.target.closest('[data-like]');
  if (botonLike) {
    e.preventDefault();
    const id = botonLike.dataset.like;
    toggleLike(id, botonLike);
    return;
  }
});