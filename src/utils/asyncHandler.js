/**
 * Enveloppe une fonction de contrôleur async pour transmettre
 * les erreurs au middleware d'erreur d'Express.
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
