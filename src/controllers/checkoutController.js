import { clearCart, getCartDetails } from '../services/cartService.js';
import { placeOrder } from '../services/orderService.js';
import { validateCheckout } from '../utils/validators.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { setFlash } from '../utils/flash.js';

export const show = asyncHandler(async (req, res) => {
  const cart = await getCartDetails(req);

  if (!cart.items.length) {
    setFlash(req, 'info', 'Votre panier est vide. Ajoutez des articles avant de commander.');
    return res.redirect('/panier');
  }

  const user = req.session.user;

  return res.render('checkout', {
    title: 'Finaliser ma commande',
    cart,
    errors: {},
    values: {
      name: user?.name || '',
      email: user?.email || '',
      phone: '',
      address: '',
      city: '',
      postalCode: '',
      country: 'France',
      paymentMethod: 'cod',
      notes: '',
    },
  });
});

export const submit = asyncHandler(async (req, res) => {
  const cart = await getCartDetails(req);

  if (!cart.items.length) {
    setFlash(req, 'error', 'Votre panier est vide.');
    return res.redirect('/panier');
  }

  const { errors, isValid, values } = validateCheckout(req.body);

  const renderForm = () =>
    res.status(400).render('checkout', {
      title: 'Finaliser ma commande',
      cart,
      errors,
      values,
    });

  if (!isValid) return renderForm();

  try {
    const order = await placeOrder({
      userId: req.session.user?.uid || null,
      customer: {
        name: values.name,
        email: values.email,
        phone: values.phone,
      },
      shipping: {
        address: values.address,
        city: values.city,
        postalCode: values.postalCode,
        country: values.country,
      },
      paymentMethod: values.paymentMethod,
      notes: values.notes,
      cart,
    });

    clearCart(req);
    req.session.lastOrderId = order.id;

    return res.redirect(`/confirmation/${order.id}`);
  } catch (error) {
    errors.global = error.message;
    return renderForm();
  }
});
