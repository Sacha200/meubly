import { supabase } from "../supabase.js";

const UNAUTHENTICATED = { error: "Authentification requise" };

/** Utilisateur du jeton Bearer, null si le header manque ou si Supabase Auth refuse le jeton. */
async function userFromRequest(req) {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) return null;
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  return error || !user ? null : user;
}

const isBanned = (user) => Boolean(user.banned_until) && new Date(user.banned_until) > new Date();

/**
 * Verifie le jeton Bearer aupres de Supabase Auth et place l'utilisateur dans `req.user`.
 * - 401 : header absent, schema autre que Bearer, jeton refuse ou expire ;
 * - 403 : compte bloque (`banned_until` dans le futur), verifie a chaque requete pour qu'un
 *   blocage prenne effet sans attendre l'expiration du jeton.
 */
export const requireAuth = async (req, res, next) => {
  try {
    const user = await userFromRequest(req);
    if (!user) return res.status(401).json(UNAUTHENTICATED);
    if (isBanned(user)) return res.status(403).json({ error: "Compte bloque" });
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

/**
 * Comme requireAuth, sans jamais refuser : `req.user` est renseigne si le jeton est valide et le
 * compte non bloque ; sinon (pas de jeton, jeton refuse, Auth injoignable) la requete reste anonyme.
 */
export const optionalAuth = async (req, res, next) => {
  try {
    const user = await userFromRequest(req);
    if (user && !isBanned(user)) req.user = user;
  } catch (error) {
    console.error("[auth] jeton facultatif ignore", error.message);
  }
  next();
};
