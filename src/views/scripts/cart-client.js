// ── TOAST ─────────────────────────────────────────────────────────────────────
function mostrarToast(mensaje, tipo = 'success') {
  const colores = { success: '#4caf50', error: '#e53935', info: '#1976d2' };
  const toast = document.createElement('div');
  toast.textContent = mensaje;
  toast.style.cssText = `
    position:fixed; bottom:90px; right:20px;
    background:${colores[tipo] || colores.success};
    color:#fff; padding:12px 20px; border-radius:6px;
    font-size:14px; z-index:9999;
    box-shadow:0 4px 12px rgba(0,0,0,.2);
    opacity:0; transform:translateY(10px);
    transition:opacity .3s,transform .3s;
  `;
  document.body.appendChild(toast);
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  });
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ── CONTADOR DEL CARRITO ──────────────────────────────────────────────────────
function actualizarContador(totalQty) {
  document.querySelectorAll('.total-item-round').forEach(el => {
    el.textContent = totalQty;
    el.style.display = totalQty > 0 ? '' : 'none';
  });
}

// ── AGREGAR AL CARRO ──────────────────────────────────────────────────────────
async function agregarAlCarro(productoId, boton) {
  const textoOriginal = boton.innerHTML;
  boton.disabled = true;
  boton.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i>Agregando...';
  try {
    const res  = await fetch(`/api/cart/add/${productoId}`, { method: 'POST' });
    const data = await res.json();
    if (data.ok) {
      actualizarContador(data.totalQty);
      mostrarToast(`✓ ${data.producto.title} agregado al carro`);
      boton.innerHTML = '<i class="fas fa-check me-1"></i>¡Agregado!';
      boton.style.background = '#4caf50';
      setTimeout(() => {
        boton.innerHTML = textoOriginal;
        boton.style.background = '';
        boton.disabled = false;
      }, 1500);
    } else {
      mostrarToast(data.message || 'Error al agregar', 'error');
      boton.innerHTML = textoOriginal;
      boton.disabled = false;
    }
  } catch {
    mostrarToast('Error de conexión', 'error');
    boton.innerHTML = textoOriginal;
    boton.disabled = false;
  }
}

// ── ELIMINAR DEL CARRO ────────────────────────────────────────────────────────
async function eliminarDelCarro(productoId, elementoDOM) {
  try {
    const res  = await fetch(`/api/cart/remove/${productoId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.ok) {
      if (elementoDOM) {
        elementoDOM.style.transition = 'opacity .3s,transform .3s';
        elementoDOM.style.opacity = '0';
        elementoDOM.style.transform = 'translateX(20px)';
        setTimeout(() => elementoDOM.remove(), 300);
      }
      actualizarContador(data.totalQty);
      mostrarToast('Producto eliminado', 'info');

      // Si el carrito quedó vacío, mostrar estado vacío sin recargar
      if (data.totalQty === 0) {
        const lista = document.getElementById('lista-carrito');
        const resumen = document.getElementById('resumen-carrito');
        if (lista) lista.innerHTML = `
          <div class="text-center py-5 text-muted">
            <i class="fas fa-shopping-bag fa-3x mb-3"></i>
            <h5>Tu carrito está vacío</h5>
            <a href="/" class="btn btn-dark mt-3">Ver productos</a>
          </div>`;
        if (resumen) resumen.style.display = 'none';
      }
    }
  } catch {
    mostrarToast('Error al eliminar', 'error');
  }
}

// ── LIKE / UNLIKE ─────────────────────────────────────────────────────────────
async function toggleLike(productoId, iconoEl) {
  try {
    const res  = await fetch(`/api/producto/${productoId}/like`, { method: 'POST' });
    const data = await res.json();
    if (data.ok) {
      iconoEl.classList.toggle('fas', data.like);
      iconoEl.classList.toggle('far', !data.like);
      mostrarToast(data.like ? '❤️ Agregado a favoritos' : 'Quitado de favoritos', 'info');
    }
  } catch {
    mostrarToast('Error', 'error');
  }
}

// ── PAGINACIÓN AJAX (listado de productos) ────────────────────────────────────
// Carga el contenido de la siguiente página sin recargar.
// Requiere que el contenedor de productos tenga id="productos-grid"
// y los links de paginación tengan data-page-link.
function initPaginacionAjax() {
  const grid = document.getElementById('productos-grid');
  if (!grid) return;

  document.addEventListener('click', async function(e) {
    const link = e.target.closest('[data-page-link]');
    if (!link) return;
    e.preventDefault();

    const url = link.href;
    link.style.opacity = '.5';

    try {
      const res  = await fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      const html = await res.text();

      // Parsea el HTML recibido y extrae solo el grid y la paginación
      const parser = new DOMParser();
      const doc    = parser.parseFromString(html, 'text/html');
      const nuevoGrid = doc.getElementById('productos-grid');
      const nuevaPag  = doc.getElementById('paginacion');

      if (nuevoGrid) {
        grid.innerHTML = nuevoGrid.innerHTML;
        grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (nuevaPag) {
        const pagActual = document.getElementById('paginacion');
        if (pagActual) pagActual.innerHTML = nuevaPag.innerHTML;
      }

      // Actualiza la URL sin recargar
      window.history.pushState({}, '', url);
    } catch {
      // Si falla AJAX, navega normalmente
      window.location.href = url;
    } finally {
      link.style.opacity = '1';
    }
  });
}

// ── SELECCIÓN DE TALLE (guarda en sessionStorage para el add-to-cart) ─────────
function initSeleccionTalle() {
  document.querySelectorAll('.talle-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.talle-btn').forEach(b => {
        b.classList.remove('btn-dark');
        b.classList.add('btn-outline-dark');
      });
      this.classList.remove('btn-outline-dark');
      this.classList.add('btn-dark');
      // Guarda el talle seleccionado para poder enviarlo junto al add-to-cart
      sessionStorage.setItem('talleSeleccionado', this.textContent.trim());
    });
  });
}

// ── DELEGACIÓN DE EVENTOS (punto de entrada único) ────────────────────────────
document.addEventListener('click', function(e) {
  // Agregar al carrito
  const botonCarro = e.target.closest('[data-add-to-cart]');
  if (botonCarro) {
    e.preventDefault();
    agregarAlCarro(botonCarro.dataset.addToCart, botonCarro);
    return;
  }

  // Eliminar del carrito
  const botonEliminar = e.target.closest('[data-remove-from-cart]');
  if (botonEliminar) {
    e.preventDefault();
    // Busca el elemento padre que representa la fila del producto
    const tarjeta = botonEliminar.closest('.card');
    eliminarDelCarro(botonEliminar.dataset.removeFromCart, tarjeta || botonEliminar.parentElement);
    return;
  }

  // Like
  const botonLike = e.target.closest('[data-like]');
  if (botonLike) {
    e.preventDefault();
    toggleLike(botonLike.dataset.like, botonLike.querySelector('i') || botonLike);
    return;
  }
});

// ── INIT ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function() {
  initPaginacionAjax();
  initSeleccionTalle();
});
