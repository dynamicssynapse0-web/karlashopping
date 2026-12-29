import { parsePrice } from './money.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isEmail = (value) => EMAIL_REGEX.test(String(value || '').trim());

export function validateProduct(body) {
  const errors = {};
  const values = {
    name: String(body.name || '').trim(),
    slug: String(body.slug || '').trim(),
    description: String(body.description || '').trim(),
    price: String(body.price || '').trim(),
    compareAtPrice: String(body.compareAtPrice || '').trim(),
    category: String(body.category || '').trim(),
    stock: String(body.stock ?? '').trim(),
    image: String(body.image || '').trim(),
    featured: body.featured === 'on' || body.featured === true || body.featured === 'true',
  };

  if (values.name.length < 3) errors.name = 'Le nom doit contenir au moins 3 caractères.';

  const price = parsePrice(values.price);
  if (!Number.isFinite(price) || price <= 0) errors.price = 'Indiquez un prix valide supérieur à 0.';

  let compareAtPrice = null;
  if (values.compareAtPrice) {
    compareAtPrice = parsePrice(values.compareAtPrice);
    if (!Number.isFinite(compareAtPrice) || compareAtPrice <= price) {
      errors.compareAtPrice = 'Le prix barré doit être supérieur au prix de vente.';
    }
  }

  if (!values.category) errors.category = 'Choisissez une catégorie.';

  const stock = Number(values.stock);
  if (!Number.isInteger(stock) || stock < 0) errors.stock = 'Le stock doit être un entier positif.';

  if (values.description.length < 10) {
    errors.description = 'Ajoutez une description d’au moins 10 caractères.';
  }

  if (values.image && !/^(https?:\/\/|\/)/i.test(values.image)) {
    errors.image = 'Utilisez une URL d’image valide (https://…).';
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
    values: {
      name: values.name,
      slug: values.slug,
      description: values.description,
      price: Number.isFinite(price) ? price : 0,
      compareAtPrice,
      category: values.category,
      stock: Number.isInteger(stock) ? stock : 0,
      image: values.image,
      featured: values.featured,
    },
  };
}

export function validateCheckout(body) {
  const errors = {};
  const values = {
    name: String(body.name || '').trim(),
    email: String(body.email || '').trim(),
    phone: String(body.phone || '').trim(),
    address: String(body.address || '').trim(),
    city: String(body.city || '').trim(),
    postalCode: String(body.postalCode || '').trim(),
    country: String(body.country || 'France').trim(),
    paymentMethod: String(body.paymentMethod || 'cod'),
    notes: String(body.notes || '').trim(),
  };

  if (values.name.length < 2) errors.name = 'Indiquez votre nom complet.';
  if (!isEmail(values.email)) errors.email = 'Indiquez une adresse email valide.';
  if (values.phone.replace(/\D/g, '').length < 6) errors.phone = 'Indiquez un numéro de téléphone valide.';
  if (values.address.length < 5) errors.address = 'Indiquez votre adresse complète.';
  if (values.city.length < 2) errors.city = 'Indiquez votre ville.';
  if (values.postalCode.length < 3) errors.postalCode = 'Indiquez votre code postal.';
  if (values.country.length < 2) errors.country = 'Indiquez votre pays.';
  if (!['cod', 'card'].includes(values.paymentMethod)) {
    errors.paymentMethod = 'Choisissez un mode de paiement.';
  }

  return { errors, isValid: Object.keys(errors).length === 0, values };
}

export function validateCredentials({ name, email, password, confirmPassword }, { withName = false } = {}) {
  const errors = {};
  if (withName && String(name || '').trim().length < 2) {
    errors.name = 'Indiquez votre prénom et nom.';
  }
  if (!isEmail(email)) errors.email = 'Indiquez une adresse email valide.';
  if (String(password || '').length < 6) {
    errors.password = 'Le mot de passe doit contenir au moins 6 caractères.';
  }
  // Confirmation du mot de passe (quand le champ est fourni, ex. inscription).
  if (confirmPassword !== undefined && confirmPassword !== null) {
    if (String(confirmPassword) !== String(password || '')) {
      errors.confirmPassword = 'Les mots de passe ne correspondent pas.';
    }
  }
  return { errors, isValid: Object.keys(errors).length === 0 };
}
