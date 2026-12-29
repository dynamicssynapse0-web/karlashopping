import { config, supabaseWebConfig } from '../config/env.js';
import { getCartCount } from '../services/cartService.js';
import { isAuthReady, isDemo } from '../services/authService.js';
import { STATUS_LABELS } from '../services/orderService.js';
import { formatDate, formatDateTime } from '../utils/dates.js';

export function attachLocals(req, res, next) {
  const flash = req.session?.flash || null;
  if (flash) delete req.session.flash;

  const priceFormatter = new Intl.NumberFormat(config.locale, {
    style: 'currency',
    currency: config.currency,
  });

  const demoMode = isDemo();
  const webConfig = supabaseWebConfig.enabled
    ? {
        apiKey: supabaseWebConfig.apiKey,
        authDomain: supabaseWebConfig.authDomain,
        projectId: supabaseWebConfig.projectId,
        supabaseUrl: supabaseWebConfig.supabaseUrl,
        supabaseAnonKey: supabaseWebConfig.supabaseAnonKey,
        storageBucket: supabaseWebConfig.storageBucket,
        messagingSenderId: supabaseWebConfig.messagingSenderId,
        appId: supabaseWebConfig.appId,
        ...(supabaseWebConfig.measurementId
          ? { measurementId: supabaseWebConfig.measurementId }
          : {}),
        liveSupabase: !demoMode,
      }
    : null;

  res.locals.appName = `${config.storeName}`;
  res.locals.storeName = config.storeName;
  res.locals.user = req.session?.user || null;
  res.locals.cartCount = getCartCount(req);
  res.locals.flash = flash;
  res.locals.currentPath = req.path;
  res.locals.demoMode = demoMode;
  res.locals.authReady = isAuthReady();
  res.locals.adminEmail = config.adminEmail;
  res.locals.adminEmails = config.adminEmails || [];
  res.locals.supabaseWebConfig = webConfig;
  res.locals.supabaseConfigJson = webConfig
    ? JSON.stringify(webConfig).replace(/</g, '\\u003c')
    : '';
  res.locals.freeShippingThreshold = config.freeShippingThreshold;
  res.locals.statusLabels = STATUS_LABELS;
  res.locals.formatPrice = (value) => priceFormatter.format(Number(value) || 0);
  res.locals.formatDate = formatDate;
  res.locals.formatDateTime = formatDateTime;
  res.locals.year = new Date().getFullYear();

  next();
}