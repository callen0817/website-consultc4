import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminShell from "./AdminShell";
import { toast } from "@/hooks/use-toast";

type U = { user_id: string; email: string; created_at: string; last_sign_in_at: string | null; roles: string[]; contacts_added: number };
const ROLES = [
  { role: "researcher", label: "Researcher" },
  { role: "staff", label: "Staff" },
  { role: "admin", label: "Admin" },
];
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString() : "—");

/** Admin-only access control. Removing access deletes roles only — the account and its saved work stay. */
const Users = () => {
  const [users, setUsers] = useState<U[] | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const load = async () => {
    const { data, error } = await (supabase.rpc as any)("admin_list_users");
    if (error) return toast({ title: "Could not load users", description: error.message, variant: "destructive" });
    setUsers(data);
  };
  useEffect(() => { load(); supabase.auth.getUser().then(({ data }) => setMe(data.user?.id ?? null)); }, []);

  const setRole = async (u: U, role: string, grant: boolean) => {
    const { error } = await (supabase.rpc as any)("admin_set_role", { _user_id: u.user_id, _role: role, _grant: grant });
    if (error) return toast({ title: "Not changed", description: error.message, variant: "destructive" });
    load();
  };
  const revoke = async (u: U) => {
    if (!confirm(`Remove all access for ${u.email}? Contacts they added stay in the system.`)) return;
    const { error } = await (supabase.rpc as any)("admin_revoke_all", { _user_id: u.user_id });
    if (error) return toast({ title: "Not removed", description: error.message, variant: "destructive" });
    toast({ title: "Access removed", description: u.email });
    load();
  };

  return (
    <AdminShell>
      <h1 className="font-display text-3xl">Users &amp; access</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        New people create an account at /admin/login — they see nothing until you give them a role here.
        Removing access locks them out immediately; everything they added is kept.
      </p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              <th className="py-2 pr-4">Email</th><th className="py-2 pr-4">Joined</th><th className="py-2 pr-4">Last sign-in</th>
              <th className="py-2 pr-4">Contacts added</th><th className="py-2 pr-4">Access</th><th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {(users ?? []).map((u) => {
              const self = u.user_id === me;
              return (
                <tr key={u.user_id} className="border-b border-border align-top">
                  <td className="py-3 pr-4">{u.email}{self && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}</td>
                  <td className="py-3 pr-4">{fmt(u.created_at)}</td>
                  <td className="py-3 pr-4">{fmt(u.last_sign_in_at)}</td>
                  <td className="py-3 pr-4">{u.contacts_added}</td>
                  <td className="py-3 pr-4">
                    <div className="flex flex-wrap gap-3">
                      {ROLES.map((r) => (
                        <label key={r.role} className="flex items-center gap-1.5">
                          <input type="checkbox" disabled={self} checked={u.roles.includes(r.role)}
                            onChange={(e) => setRole(u, r.role, e.target.checked)} />
                          {r.label}
                        </label>
                      ))}
                      {!u.roles.length && <span className="text-xs text-muted-foreground">No access</span>}
                    </div>
                  </td>
                  <td className="py-3 text-right">
                    {!self && u.roles.length > 0 && (
                      <button onClick={() => revoke(u)} className="mono text-[11px] uppercase tracking-[0.14em] text-destructive hover:underline">
                        Remove access
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!users && <p className="mt-4 text-sm text-muted-foreground">Loading…</p>}
      </div>
    </AdminShell>
  );
};

export default Users;
