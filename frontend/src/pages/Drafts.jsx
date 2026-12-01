import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Loader from "../components/common/Loader.jsx";
import { fetchMyPosts } from "../services/postService.js";
import parseApiError from "../utils/parseApiError.js";

export default function Drafts() {
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    fetchMyPosts({ status: "draft", limit: 50 })
      .then((result) => { if (!ignore) setDrafts(result.posts || []); })
      .catch((err) => { if (!ignore) setError(parseApiError(err).message); })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, []);

  if (loading) return <Loader label="Loading drafts..." />;

  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Drafts</h1>
        <Link to="/posts/new" className="rounded-md bg-emerald-600 px-4 py-2 font-medium hover:bg-emerald-500">New article</Link>
      </div>
      <div className="mt-6"><Alert>{error}</Alert></div>
      {drafts.length === 0 ? (
        <p className="mt-8 text-slate-400">No drafts found.</p>
      ) : (
        <div className="mt-6 grid gap-4">
          {drafts.map((post) => (
            <article key={post._id} className="rounded-lg border border-slate-800 p-5">
              <h2 className="text-xl font-semibold">{post.title}</h2>
              {post.excerpt && <p className="mt-2 text-slate-400">{post.excerpt}</p>}
              <Link to={`/posts/${post._id}/edit`} className="mt-4 inline-block text-emerald-400 hover:underline">Edit draft</Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
