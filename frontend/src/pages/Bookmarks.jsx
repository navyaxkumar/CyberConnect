import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Loader from "../components/common/Loader.jsx";
import { fetchBookmarks, removeBookmark } from "../services/communityService.js";
import parseApiError from "../utils/parseApiError.js";

export default function Bookmarks() {
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchBookmarks({ limit: 50 });
      setBookmarks(result.bookmarks || []);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const remove = async (postId) => {
    try {
      await removeBookmark(postId);
      setBookmarks((current) => current.filter((item) => item.post?._id !== postId));
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  if (loading) return <Loader label="Loading bookmarks..." />;

  return (
    <section>
      <h1 className="text-3xl font-bold">Bookmarks</h1>
      <div className="mt-6"><Alert>{error}</Alert></div>
      {bookmarks.length === 0 ? (
        <p className="mt-8 text-slate-400">You have no bookmarked articles.</p>
      ) : (
        <div className="mt-6 grid gap-4">
          {bookmarks.map((bookmark) => {
            const post = bookmark.post;
            if (!post) return null;
            return (
              <article key={bookmark._id} className="flex items-start justify-between gap-4 rounded-lg border border-slate-800 p-5">
                <div>
                  <Link to={`/posts/${post.slug}`} className="text-xl font-semibold hover:text-emerald-400">{post.title}</Link>
                  {post.excerpt && <p className="mt-2 text-slate-400">{post.excerpt}</p>}
                </div>
                <button type="button" onClick={() => remove(post._id)} className="shrink-0 rounded-md border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800">
                  Remove
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
