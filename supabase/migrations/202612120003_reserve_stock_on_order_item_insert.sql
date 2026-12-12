-- Reserve inventory atomically as each order item is inserted.
-- The existing order-status trigger recognises this ledger row and will not
-- deduct the same stock again when the order is later dispatched.
-- Cancellation continues to restore the reservation through the existing
-- apply_order_inventory_transition() trigger.
DROP TRIGGER IF EXISTS order_items_reserve_stock ON public.order_items;

CREATE TRIGGER order_items_reserve_stock
AFTER INSERT ON public.order_items
FOR EACH ROW
EXECUTE FUNCTION public.reserve_order_item_stock();
