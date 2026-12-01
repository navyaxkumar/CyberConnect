import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Loader from "../components/common/Loader.jsx";
import useAuth from "../hooks/useAuth.js";
import { fetchPosts } from "../services/postService.js";
import parseApiError from "../utils/parseApiError.js";

export default function Home() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1 });

  const page = Number(searchParams.get("page") || "1");
  const tag = searchParams.get("tag") || "";
  const q = searchParams.get("q") || "";
  const sort = searchParams.get("sort") || "newest";

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError("");
    fetchPosts({ page, tag: tag || undefined, q: q || undefined, sort, limit: 10 })
      .then((result) => {
        if (ignore) return;
        setPosts(result.posts);
        setPagination({ currentPage: result.currentPage, totalPages: result.totalPages });
      })
      .catch((err) => {
        if (!ignore) setError(parseApiError(err).message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [page, tag, q, sort]);

  const updateParam = (name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.set("page", "1");
    setSearchParams(next);
  };

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">
            {user ? `Welcome back, ${user.username}` : "Welcome to CyberConnect"}
          </h1>
          <p className="mt-2 text-slate-400">Cybersecurity writing and community discussion.</p>
        </div>
        {user && (
          <Link to="/posts/new" className="rounded-md bg-emerald-600 px-4 py-2 font-medium hover:bg-emerald-500">
            Write article
          </Link>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <input
          value={q}
          onChange={(event) => updateParam("q", event.target.value)}
          placeholder="Search articles"
          className="min-w-60 rounded-md border border-slate-700 bg-slate-950 px-3 py-2"
        />
        <select value={sort} onChange={(event) => updateParam("sort", event.target.value)} className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2">
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="updated">Recently updated</option>
          <option value="popular">Popular</option>
        </select>
        {tag && (
          <button type="button" onClick={() => updateParam("tag", "")} className="rounded-md border border-slate-700 px-3 py-2">
            Tag: {tag} x
          </button>
        )}
      </div>

      {loading ? (
        <Loader label="Loading articles..." />
      ) : error ? (
        <div className="mt-6"><Alert>{error}</Alert></div>
      ) : posts.length === 0 ? (
        <p className="mt-8 text-slate-400">No published articles found.</p>
      ) : (
        <div className="mt-8 grid gap-4">
          {posts.map((post) => (
            <article key={post._id} className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
              <p className="text-xs uppercase tracking-wide text-emerald-400">{post.category}</p>
              <Link to={`/posts/${post.slug}`} className="mt-2 block text-xl font-semibold hover:text-emerald-400">
                {post.title}
              </Link>
              {post.excerpt && <p className="mt-2 text-slate-300">{post.excerpt}</p>}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
                {post.author ? (
                  <Link to={`/users/${encodeURIComponent(post.author.username)}`} className="hover:text-slate-200">
                    {post.author.username}
                  </Link>
                ) : <span>Unknown author</span>}
                {post.publishedAt && <time>{new Date(post.publishedAt).toLocaleDateString()}</time>}
              </div>
              {post.tags?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {post.tags.map((item) => (
                    <button key={item} type="button" onClick={() => updateParam("tag", item)} className="text-xs text-slate-400 hover:text-emerald-400">
                      #{item}
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="mt-6 flex gap-3">
          <button type="button" disabled={page <= 1} onClick={() => updateParam("page", String(page - 1))} className="rounded-md border border-slate-700 px-3 py-2 disabled:opacity-50">Previous</button>
          <span className="px-2 py-2 text-sm text-slate-400">Page {pagination.currentPage} of {pagination.totalPages}</span>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => updateParam("page", String(page + 1))} className="rounded-md border border-slate-700 px-3 py-2 disabled:opacity-50">Next</button>
        </div>
      )}
    </section>
  );
}