import { useEffect } from "react";
import { PageHeader } from "./dashboard";
import { OrdersTable } from "@/components/orders-table";

export default function OrdersPage() {
  useEffect(() => {
    document.title = "orders - faketrades";
  }, []);
  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-4">
      <PageHeader title="Orders" sub="Your limit and stop orders that fill automatically." />
      <OrdersTable />
    </div>
  );
}
