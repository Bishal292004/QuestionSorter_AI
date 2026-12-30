import { supabaseAdmin } from '../config/supabase.js';

export const profileController = {
  async getProfile(req, res, next) {
    try {
      const { data, error } = await supabaseAdmin
        .from('profiles')
        .select('id, email, full_name, avatar_url, preferences, created_at, updated_at')
        .eq('id', req.user.id)
        .maybeSingle();

      if (error) throw error;
      res.json({
        success: true,
        data: data || { id: req.user.id, email: req.user.email, full_name: '' },
      });
    } catch (err) {
      next(err);
    }
  },

  async updateProfile(req, res, next) {
    try {
      const { full_name, preferences } = req.body;
      const updates = { id: req.user.id, email: req.user.email };
      if (full_name !== undefined) updates.full_name = String(full_name).trim();
      if (preferences !== undefined && typeof preferences === 'object') {
        updates.preferences = preferences;
      }

      const { data, error } = await supabaseAdmin
        .from('profiles')
        .upsert(updates, { onConflict: 'id' })
        .select()
        .single();

      if (error) throw error;
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
