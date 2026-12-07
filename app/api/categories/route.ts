import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ok } from "@/lib/api/responses";

const CANONICAL_CATEGORIES = [
  { id: "cat-electrician", slug: "electrician", title: "Electrician", type: "private", icon_key: "zap" },
  { id: "cat-plumber", slug: "plumber", title: "Plumber", type: "private", icon_key: "wrench" },
  { id: "cat-carpenter", slug: "carpenter", title: "Carpenter", type: "private", icon_key: "hammer" },
  { id: "cat-mechanic", slug: "mechanic", title: "Mechanic", type: "private", icon_key: "cog" },
  { id: "cat-painter", slug: "painter", title: "Painter", type: "private", icon_key: "paintbrush" },
  { id: "cat-mason", slug: "mason", title: "Mason", type: "private", icon_key: "brick-wall" },
  { id: "cat-home-cleaning", slug: "home-cleaning", title: "Home Cleaning", type: "private", icon_key: "sparkles" },
  { id: "cat-appliance-repair", slug: "appliance-repair", title: "Appliance Repair", type: "private", icon_key: "plug" },
  { id: "cat-farm-equipment", slug: "farm-equipment", title: "Farm Equipment", type: "private", icon_key: "tractor" },
  { id: "cat-road-repair", slug: "road-repair", title: "Road Repair", type: "civic", icon_key: "construction" },
  { id: "cat-street-lights", slug: "street-lights", title: "Street Lights", type: "civic", icon_key: "lightbulb" },
  { id: "cat-garbage-collection", slug: "garbage-collection", title: "Garbage Collection", type: "civic", icon_key: "trash-2" },
  { id: "cat-drainage", slug: "drainage", title: "Drainage", type: "civic", icon_key: "droplets" },
  { id: "cat-public-water", slug: "public-water", title: "Public Water", type: "civic", icon_key: "waves" },
  { id: "cat-tree-maintenance", slug: "tree-maintenance", title: "Tree Maintenance", type: "civic", icon_key: "trees" },
  { id: "cat-sanitation", slug: "sanitation", title: "Sanitation", type: "civic", icon_key: "shield-check" },
] as const;

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("service_categories")
      .select("id, slug, title, type, icon_key")
      .eq("active", true)
      .order("type", { ascending: false })
      .order("title", { ascending: true });

    if (!error && data && data.length > 0) {
      return ok(data);
    }
  }

  return ok([...CANONICAL_CATEGORIES]);
}
