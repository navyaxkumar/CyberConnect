import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Loader from "../components/common/Loader.jsx";
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from "../services/communityService.js";
import parseApiError from "../utils/parseApiError.js";

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const result = await fetchNotifications({ limit: 50 });
      setNotifications(result.notifications || []);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const markRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((current) => current.map((item) => item._id === id ? { ...item, readAt: new Date().toISOString() } : item));
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  const markAll = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  if (loading) return <Loader label="Loading notifications..." />;

  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Notifications</h1>
        <button type="button" onClick={markAll} className="rounded-md border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800">Mark all read</button>
      </div>
      <div className="mt-6"><Alert>{error}</Alert></div>
      {notifications.length === 0 ? (
        <p className="mt-8 text-slate-400">No notifications yet.</p>
      ) : (
        <div className="mt-6 grid gap-3">
          {notifications.map((item) => (
            <article key={item._id} className={`rounded-lg border p-4 ${item.readAt ? "border-slate-800" : "border-emerald-700 bg-emerald-950/20"}`}>
              <p className="text-sm text-slate-300">{item.message || item.type?.replaceAll("_", " ")}</p>
              {item.post?.slug && <Link to={`/posts/${item.post.slug}`} className="mt-2 inline-block text-emerald-400 hover:underline">{item.post.title}</Link>}
              {!item.readAt && (
                <button type="button" onClick={() => markRead(item._id)} className="mt-3 block text-xs text-slate-400 hover:text-white">Mark as read</button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
