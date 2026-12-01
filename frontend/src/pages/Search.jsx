import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Loader from "../components/common/Loader.jsx";
import { searchContent } from "../services/communityService.js";
import parseApiError from "../utils/parseApiError.js";

export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const type = params.get("type") || "all";
  const [input, setInput] = useState(q);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (q.trim().length < 2) { setResult(null); return; }
    let ignore = false;
    setLoading(true);
    setError("");
    searchContent({ q: q.trim(), type, limit: 20 })
      .then((data) => { if (!ignore) setResult(data); })
      .catch((err) => { if (!ignore) setError(parseApiError(err).message); })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [q, type]);

  const submit = (event) => {
    event.preventDefault();
    const next = new URLSearchParams(params);
    if (input.trim()) next.set("q", input.trim()); else next.delete("q");
    setParams(next);
  };

  return (
    <section>
      <h1 className="text-3xl font-bold">Search</h1>
      <form onSubmit={submit} className="mt-5 flex flex-wrap gap-3">
        <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Search posts, users or tags" className="min-w-72 flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 py-2" />
        <select value={type} onChange={(event) => setParams({ q, type: event.target.value })} className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2">
          <option value="all">All</option>
          <option value="posts">Posts</option>
          <option value="users">Users</option>
          <option value="tags">Tags</option>
        </select>
        <button type="submit" className="rounded-md bg-emerald-600 px-4 py-2 font-medium">Search</button>
      </form>
      <div className="mt-6"><Alert>{error}</Alert></div>
      {loading ? <Loader label="Searching..." /> : result && (
        <div className="mt-6 grid gap-6">
          {result.posts?.posts?.length > 0 && (
            <div>
              <h2 className="mb-3 text-xl font-semibold">Posts</h2>
              <div className="grid gap-3">
                {result.posts.posts.map((post) => (
                  <Link key={post._id} to={`/posts/${post.slug}`} className="rounded-lg border border-slate-800 p-4 hover:border-emerald-700">
                    <span className="font-semibold">{post.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
          {result.users?.users?.length > 0 && (
            <div>
              <h2 className="mb-3 text-xl font-semibold">Users</h2>
              {result.users.users.map((user) => <Link key={user.username} to={`/users/${encodeURIComponent(user.username)}`} className="mr-3 inline-block rounded-full border border-slate-700 px-3 py-1 text-emerald-400">@{user.username}</Link>)}
            </div>
          )}
          {result.tags?.tags?.length > 0 && (
            <div>
              <h2 className="mb-3 text-xl font-semibold">Tags</h2>
              {result.tags.tags.map((tag) => <Link key={tag} to={`/?tag=${encodeURIComponent(tag)}`} className="mr-3 text-slate-300 hover:text-emerald-400">#{tag}</Link>)}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
