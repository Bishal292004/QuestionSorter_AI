import { supabaseAdmin } from '../config/supabase.js';
import { getSetupStatus } from '../config/env.js';
import { UnauthorizedError, ServiceUnavailableError } from '../utils/errors.js';

export async function requireAuth(req, _res, next) {
  try {
    const setup = getSetupStatus();
    if (!setup.supabaseConfigured || !supabaseAdmin) {
      throw new ServiceUnavailableError(
        'Supabase is not configured. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in backend/.env.',
        { missing: setup.missing }
      );
    }

    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid Authorization Bearer token');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedError('Empty authentication token');
    }

    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) {
      throw new UnauthorizedError('Invalid or expired session token');
    }

    req.user = {
      id: data.user.id,
      email: data.user.email,
    };
    req.accessToken = token;
    next();
  } catch (err) {
    next(err);
  }
}
