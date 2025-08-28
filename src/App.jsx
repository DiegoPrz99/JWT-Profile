import React, { useEffect, useMemo, useRef, useState } from "react";

// ===== Config =====
const API_BASE = "http://46.202.88.87:8010";
const LOGIN_URL = `${API_BASE}/usuarios/api/login/`;
const PROFILE_URL = `${API_BASE}/usuarios/api/perfil/`;
const PROFILE_EDIT_URL = `${API_BASE}/usuarios/api/usuario/perfil/`;
const PHOTO_URL = `${API_BASE}/usuarios/api/perfil/foto/`;

const LS_ACCESS = "access_token";
const LS_REFRESH = "refresh_token";

// ===== Utilities =====
async function apiFetch(url, { method = "GET", body, token, headers = {}, retryOn405Post = false } = {}) {
  const h = new Headers(headers);
  if (token) h.set("Authorization", `Bearer ${token}`);
  if (body && !(body instanceof FormData)) h.set("Content-Type", "application/json");

  const res = await fetch(url, { method, headers: h, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });

  // Optional fallback when PATCH might be blocked and server expects POST
  if (retryOn405Post && res.status === 405) {
    const res2 = await fetch(url, { method: "POST", headers: h, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
    return res2;
  }
  return res;
}

function classNames(...xs) { return xs.filter(Boolean).join(" "); }

function Banner({ kind = "info", children, onClose }) {
  const palette = {
    success: "bg-green-50 border-green-300 text-green-900",
    error: "bg-red-50 border-red-300 text-red-900",
    info: "bg-blue-50 border-blue-300 text-blue-900",
    warning: "bg-yellow-50 border-yellow-300 text-yellow-900",
  };
  return (
    <div className={classNames("border rounded-2xl p-3 text-sm flex items-start gap-2", palette[kind])}>
      <div className="flex-1">{children}</div>
      {onClose && (
        <button onClick={onClose} className="px-2 py-1 rounded-xl border">×</button>
      )}
    </div>
  );
}

function Card({ title, actions, children }) {
  return (
    <div className="rounded-2xl shadow-md border bg-white p-6 md:p-8 transition hover:shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
        <div className="flex items-center gap-2">{actions}</div>
      </div>
      <div>{children}</div>
    </div>
  );
}

// ===== Auth & App State =====
function useAuthState() {
  const [access, setAccess] = useState(() => localStorage.getItem(LS_ACCESS) || "");
  const [refresh, setRefresh] = useState(() => localStorage.getItem(LS_REFRESH) || "");
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const isAuthed = !!access;

  const saveTokens = (accessToken, refreshToken) => {
    setAccess(accessToken);
    setRefresh(refreshToken || "");
    localStorage.setItem(LS_ACCESS, accessToken || "");
    if (refreshToken) localStorage.setItem(LS_REFRESH, refreshToken);
  };

  const logout = () => {
    saveTokens("", "");
    localStorage.removeItem(LS_ACCESS);
    localStorage.removeItem(LS_REFRESH);
    setProfile(null);
  };

  const fetchProfile = async () => {
    if (!access) return;
    setLoadingProfile(true);
    try {
      const res = await apiFetch(PROFILE_URL, { method: "GET", token: access });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || json?.message || `Error ${res.status}`);
      setProfile(json.data);
      return json.data;
    } catch (e) {
      console.error(e);
      throw e;
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    if (access) fetchProfile().catch(() => {});
  }, [access]);

  return { access, refresh, profile, isAuthed, saveTokens, logout, setProfile, fetchProfile, loadingProfile };
}

function LoginForm({ onLogin }) {
  const [username, setUsername] = useState("carlosandresmoreno");
  const [password, setPassword] = useState("90122856_Hanz");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await apiFetch(LOGIN_URL, { method: "POST", body: { username, password } });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || json?.message || "Login failed");
      if (!json?.data.access) throw new Error("No access token returned");
      onLogin(json.data.access, json.data.refresh || "");
      setMsg({ kind: "success", text: "Inicio de sesión exitoso." });
    } catch (e) {
      setMsg({ kind: "error", text: e.message });
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Card title="🔐 Bienvenido">
      <form onSubmit={submit} className="grid gap-4 w-80">
        {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}

        <label className="grid gap-1">
          <span className="text-sm text-gray-600">Usuario</span>
          <input
            className="border rounded-xl p-2 bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            value={username}
            onChange={(e)=>setUsername(e.target.value)}
            placeholder="usuario"
          />
        </label>

        <label className="grid gap-1">
          <span className="text-sm text-gray-600">Contraseña</span>
          <input
            type="password"
            className="border rounded-xl p-2 bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            value={password}
            onChange={(e)=>setPassword(e.target.value)}
            placeholder="••••••"
          />
        </label>

        <button
          disabled={submitting}
          className="rounded-xl px-4 py-2 font-medium bg-blue-600 text-white hover:bg-blue-700 shadow disabled:opacity-50 transition"
        >
          {submitting ? "Ingresando…" : "Ingresar"}
        </button>

        <p className="text-xs text-gray-500 text-center">
          Los tokens se guardarán en localStorage.
        </p>
      </form>
    </Card>
  );
}

function KeyValue({ label, value, href }) {
  const v = value ?? "—";
  const content = href ? (
    <a className="text-blue-700 underline break-all" href={href} target="_blank" rel="noreferrer">{v}</a>
  ) : (
    <span>{v}</span>
  );
  return (
    <div className="grid grid-cols-3 gap-2 items-start text-sm">
      <div className="text-gray-500">{label}</div>
      <div className="col-span-2 break-words">{content}</div>
    </div>
  );
}

function ProfileView({ profile }) {
  const user = profile?.basic_info || {};
  let photoUrl = profile.basic_info?.foto || null;
  if (photoUrl && !photoUrl.startsWith("http")) {
    photoUrl = `${API_BASE}${photoUrl}`;
  }
  return (
    <Card title="Perfil">
      <div className="flex flex-col md:flex-row gap-6">
        <div className="flex flex-col items-center gap-2">
          <div className="w-36 h-36 rounded-2xl overflow-hidden border bg-gray-50">
            {photoUrl ? (
              <img src={photoUrl} alt="foto" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full grid place-items-center text-gray-400 text-xs">Sin foto</div>
            )}
          </div>
          <div className="text-center">
            <div className="font-semibold">{user.first_name || "Nombre"} {user.last_name || "Apellido"}</div>
            <div className="text-sm text-gray-600">{user.email || "correo@dominio"}</div>
          </div>
        </div>
        <div className="flex-1 grid gap-2">
          <KeyValue label="Biografía" value={profile.basic_info?.biografia} />
          <KeyValue label="Teléfono" value={profile.basic_info?.telefono} />
          <KeyValue label="Tipo usuario" value={profile?.tipo_usuario} />
          <KeyValue label="Naturaleza" value={profile.tipo_naturaleza?.nombre} />
          <KeyValue label="Documento" value={profile.basic_info?.documento} />
          <KeyValue label="LinkedIn" value={profile.basic_info.redes_sociales?.linkedin} href={profile.basic_info.redes_sociales?.linkedin} />
          <KeyValue label="Twitter" value={profile.basic_info.redes_sociales?.twitter} href={profile.basic_info.redes_sociales?.twitter} />
          <KeyValue label="GitHub" value={profile.basic_info.redes_sociales?.github} href={profile.basic_info.redes_sociales?.github} />
          <KeyValue label="Sitio web" value={profile.basic_info?.redes_sociales?.sitio_web} href={profile.basic_info?.redes_sociales?.sitio_web} />
          <KeyValue label="Verificado" value={String(profile?.esta_verificado ?? "")} />
        </div>
      </div>
    </Card>
  );
}

function ProfileEditForm({ access, initial, onSaved }) {
  const [form, setForm] = useState(() => ({
    user: {
      first_name: initial?.basic_info?.first_name || "",
      last_name: initial?.basic_info?.last_name || "",
    },
    telefono: initial?.basic_info?.telefono || "",
    tipo_usuario: initial?.tipo_usuario || "",
    biografia: initial?.basic_info?.biografia || "",
    documento: initial?.basic_info?.documento || "",
    linkedin: initial?.basic_info?.redes_sociales?.linkedin || "",
    twitter: initial?.basic_info?.redes_sociales?.twitter || "",
    github: initial?.basic_info?.redes_sociales?.github || "",
    sitio_web: initial?.basic_info?.redes_sociales?.sitio_web || "",
    esta_verificado: String(initial?.esta_verificado ?? "false"),
  }));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  function setField(path, value) {
    setForm(prev => {
      const copy = { ...prev };
      if (path.startsWith("user.")) {
        const k = path.split(".")[1];
        copy.user = { ...prev.user, [k]: value };
      } else {
        copy[path] = value;
      }
      return copy;
    });
  }

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await apiFetch(PROFILE_EDIT_URL, { method: "PUT", token: access, body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || json?.message || `Error ${res.status}`);

      // Validate structured response
      if (json?.status && json?.data && json?.message) {
        setMsg({ kind: json.status === "success" ? "success" : "warning", text: json.message });
      } else {
        setMsg({ kind: "success", text: "Perfil actualizado correctamente" });
      }
      onSaved(json?.data || form); // refresh parent
    } catch (e) {
      setMsg({ kind: "error", text: e.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Editar perfil">
      <form onSubmit={submit} className="grid gap-3">
        {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
        <div className="grid md:grid-cols-2 gap-3">
          <label className="grid gap-1">
            <span className="text-sm">Nombre</span>
            <input className="border rounded-xl p-2" value={form.user.first_name} onChange={(e)=>setField("user.first_name", e.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="text-sm">Apellido</span>
            <input className="border rounded-xl p-2" value={form.user.last_name} onChange={(e)=>setField("user.last_name", e.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="text-sm">Teléfono</span>
            <input className="border rounded-xl p-2" value={form.telefono} onChange={(e)=>setField("telefono", e.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="text-sm">Tipo de usuario</span>
            <input className="border rounded-xl p-2" value={form.tipo_usuario} onChange={(e)=>setField("tipo_usuario", e.target.value)} />
          </label>
          <label className="grid gap-1 md:col-span-2">
            <span className="text-sm">Biografía</span>
            <textarea className="border rounded-xl p-2" rows={3} value={form.biografia} onChange={(e)=>setField("biografia", e.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="text-sm">Documento</span>
            <input className="border rounded-xl p-2" value={form.documento} onChange={(e)=>setField("documento", e.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="text-sm">LinkedIn</span>
            <input className="border rounded-xl p-2" value={form.linkedin} onChange={(e)=>setField("linkedin", e.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="text-sm">Twitter</span>
            <input className="border rounded-xl p-2" value={form.twitter} onChange={(e)=>setField("twitter", e.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="text-sm">GitHub</span>
            <input className="border rounded-xl p-2" value={form.github} onChange={(e)=>setField("github", e.target.value)} />
          </label>
          <label className="grid gap-1 md:col-span-2">
            <span className="text-sm">Sitio web</span>
            <input className="border rounded-xl p-2" value={form.sitio_web} onChange={(e)=>setField("sitio_web", e.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="text-sm">Está verificado</span>
            <select className="border rounded-xl p-2" value={form.esta_verificado} onChange={(e)=>setField("esta_verificado", e.target.value)}>
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
          </label>
        </div>
        <div className="flex gap-2">
          <button disabled={saving} className="rounded-2xl px-4 py-2 border shadow disabled:opacity-50">{saving ? "Guardando…" : "Guardar cambios"}</button>
        </div>
      </form>
    </Card>
  );
}

function PhotoUploader({ access, onUploaded }) {
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState(null);
  const [uploading, setUploading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setMsg({ kind: "warning", text: "Selecciona un archivo" });
    setUploading(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("foto", file);
      const res = await apiFetch(PHOTO_URL, { method: "PATCH", token: access, headers: {}, body: fd, retryOn405Post: true });
      const contentType = res.headers.get("content-type") || "";
      const json = contentType.includes("application/json") ? await res.json() : null;
      if (!res.ok) throw new Error(json?.detail || json?.message || `Error ${res.status}`);

      setMsg({ kind: "success", text: json?.message || "Foto actualizada correctamente" });
      onUploaded();
      setFile(null);
    } catch (e) {
      setMsg({ kind: "error", text: e.message });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card title="Actualizar foto de perfil">
      <form onSubmit={submit} className="grid gap-3">
        {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
        <input type="file" accept="image/*" onChange={(e)=>setFile(e.target.files?.[0] || null)} className="border rounded-xl p-2" />
        <button disabled={uploading} className="rounded-2xl px-4 py-2 border shadow w-fit disabled:opacity-50">{uploading ? "Subiendo…" : "Subir foto"}</button>
      </form>
    </Card>
  );
}

function Toolbar({ onLogout, onRefresh, email }) {
  return (
    <div className="flex items-center justify-between">
      <div className="font-semibold">Panel de Perfil</div>
      <div className="flex items-center gap-2 text-sm">
        <span className="hidden sm:inline text-gray-600">{email}</span>
        <button onClick={onRefresh} className="px-3 py-1.5 rounded-2xl border hover:bg-gray-50 transition shadow-sm">Refrescar</button>
        <button onClick={onLogout} className="px-3 py-1.5 rounded-2xl border hover:bg-gray-50 transition shadow-sm">Salir</button>
      </div>
    </div>
  );
}

export default function App() {
  const auth = useAuthState();
  const [tab, setTab] = useState("view"); // view | edit | photo
  const [globalMsg, setGlobalMsg] = useState(null);

  useEffect(() => {
    if (!auth.isAuthed) setTab("view");
  }, [auth.isAuthed]);

  useEffect(() => {
    if (globalMsg) {
      const t = setTimeout(() => setGlobalMsg(null), 3000);
      return () => clearTimeout(t);
    }
  }, [globalMsg]);

  return (
    <div className="min-h-dvh bg-gray-100 p-4 md:p-8">
      <div className="max-w-5xl mx-auto grid gap-4">
        <header className="grid place-items-center">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 text-center">Prueba Técnica — Frontend JWT</h1>
        </header>

        {globalMsg && <Banner kind={globalMsg.kind} onClose={()=>setGlobalMsg(null)}>{globalMsg.text}</Banner>}

        {!auth.isAuthed ? (
            <div className="flex items-center justify-center min-h-[80vh]">
              <LoginForm
                onLogin={(a, r) => {
                  auth.saveTokens(a, r);
                  setGlobalMsg({ kind: "success", text: "Sesión iniciada" });
                }}
              />
            </div>
          ) : (
          <div className="grid gap-4">
            <Card title={<Toolbar onLogout={auth.logout} onRefresh={()=>auth.fetchProfile()} email={auth.profile?.user?.email || ""} />}
                  actions={
                    <div className="flex gap-2">
                      <button onClick={()=>setTab("view")} className={classNames("px-3 py-1.5 rounded-2xl border shadow text-sm", tab==="view" && "bg-gray-50")}>Ver</button>
                      <button onClick={()=>setTab("edit")} className={classNames("px-3 py-1.5 rounded-2xl border shadow text-sm", tab==="edit" && "bg-gray-50")}>Editar</button>
                      <button onClick={()=>setTab("photo")} className={classNames("px-3 py-1.5 rounded-2xl border shadow text-sm", tab==="photo" && "bg-gray-50")}>Foto</button>
                    </div>
                  }>
              {auth.loadingProfile && <div className="text-sm text-gray-600">Cargando perfil…</div>}
              {!auth.loadingProfile && !auth.profile && (
                <Banner kind="warning">No se pudo cargar el perfil. Intenta refrescar.</Banner>
              )}
              {!auth.loadingProfile && auth.profile && (
                <div className="grid gap-4">
                  {tab === "view" && <ProfileView profile={auth.profile} />}
                  {tab === "edit" && (
                    <ProfileEditForm access={auth.access} initial={auth.profile} onSaved={async()=>{ await auth.fetchProfile(); setGlobalMsg({kind:"success", text:"Perfil actualizado"}); }} />
                  )}
                  {tab === "photo" && (
                    <PhotoUploader access={auth.access} onUploaded={async()=>{ await auth.fetchProfile(); setGlobalMsg({kind:"success", text:"Foto actualizada"}); }} />
                  )}
                </div>
              )}
            </Card>
          </div>
        )}

        <footer className="text-xs text-gray-500 text-center pt-4">
          Guardamos tokens en localStorage: "access_token" y "refresh_token". — UI responsive.
        </footer>
      </div>
    </div>
  );
}
