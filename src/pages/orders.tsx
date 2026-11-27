import { OrdersTable } from "@/components/orders-table";

export default function OrdersPage() {
  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Orders</h1>
        <p className="text-xs text-muted-foreground">
          Limit and stop orders rest here (good-till-cancelled) and fill automatically on live ticks.
        </p>
      </div>
      <OrdersTable />
    </div>
  );
}
