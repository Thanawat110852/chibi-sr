REVOKE EXECUTE ON FUNCTION public.execute_trade(uuid, uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.revert_trade(uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.expire_trades() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.cancel_banned_seller_trades() FROM anon, authenticated;