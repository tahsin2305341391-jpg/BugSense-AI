import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <EmptyState icon={<Compass />} title="This page doesn't exist" description="The address may be mistyped, or the page was moved. Head back to the overview to continue."
        action={<Button asChild><Link to="/app">Go to overview</Link></Button>} />
    </div>
  );
}
