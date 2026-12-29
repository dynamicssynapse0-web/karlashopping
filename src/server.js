import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import expressLayouts from 'express-ejs-layouts';
import helmet from 'helmet';
import methodOverride from 'method-override';
import morgan from 'morgan';
import { config } from './config/env.js';
import { initSupabase } from './config/firebase.js';
import routes from './routes/index.js';
import { attachLocals } from './middleware/locals.js';
import { errorHandler, notFound } from './middleware/errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

initSupabase();

const app = express();

app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(rootDir, 'views'));
app.use(expressLayouts);
app.set('layout', 'layouts/main');

app.disable('x-powered-by');
app.use(
  helmet({
    // Désactivé pour autoriser les polices Google Fonts et les images distantes.
    contentSecurityPolicy: false,
  }),
);
app.use(morgan(config.isProduction ? 'combined' : 'dev'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(
  express.static(path.join(rootDir, 'public'), {
    maxAge: config.isProduction ? '7d' : 0,
  }),
);

app.use(
  session({
    name: 'karla.sid',
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProduction,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  }),
);

app.use(attachLocals);
app.use(routes);
app.use(notFound);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`\n  ${config.storeName} est en ligne : http://localhost:${config.port}\n`);
});

export default app;