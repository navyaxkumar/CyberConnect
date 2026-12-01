import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import Alert from "../components/common/Alert.jsx";
import Loader from "../components/common/Loader.jsx";
import useAuth from "../hooks/useAuth.js";
import { fetchLikeSummary, fetchPost, likePost, unlikePost } from "../services/postService.js";
import parseApiError from "../utils/parseApiError.js";

export default function PostDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [like, setLike] = useState({ liked: false, likeCount: 0 });

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError("");

    fetchPost(slug)
      .then(async (loadedPost) => {
        if (ignore) return;
        setPost(loadedPost);
        const summary = await fetchLikeSummary(loadedPost._id);
        if (!ignore) setLike(summary);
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
  }, [slug]);

  const toggleLike = async () => {
    if (!post) return;
    try {
      const result = like.liked ? await unlikePost(post._id) : await likePost(post._id);
      setLike({ liked: result.liked, likeCount: result.likeCount });
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  if (loading) return <Loader label="Loading article..." />;
  if (error) return <Alert>{error}</Alert>;
  if (!post) return null;

  const canEdit = user && String(user._id) === String(post.author._id);

  return (
    <article className="mx-auto max-w-3xl">
      <div className="mb-6">
        <Link to="/" className="text-sm text-emerald-400 hover:underline">
          Back to articles
        </Link>
        <p className="mt-4 text-sm text-slate-400">
          {post.category} / {post.publishedAt ? new Date(post.publishedAt).toLocaleDateString() : "Draft"}
        </p>
        <h1 className="mt-2 text-4xl font-bold">{post.title}</h1>
        {post.excerpt && <p className="mt-4 text-lg text-slate-300">{post.excerpt}</p>}
        {post.author && (
          <Link
            to={`/users/${encodeURIComponent(post.author.username)}`}
            className="mt-4 inline-block text-emerald-400 hover:underline"
          >
            By {post.author.username}
          </Link>
        )}
      </div>

      {post.tags?.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {post.tags.map((tag) => (
            <Link
              key={tag}
              to={`/?tag=${encodeURIComponent(tag)}`}
              className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:border-emerald-500"
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}

      <div className="prose prose-invert max-w-none rounded-lg border border-slate-800 bg-slate-900/50 p-6">
        <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{post.content}</ReactMarkdown>
      </div>

      <div className="mt-6 flex items-center gap-3">
        {user ? (
          <button
            type="button"
            onClick={toggleLike}
            className="rounded-md border border-slate-700 px-4 py-2 hover:bg-slate-800"
          >
            {like.liked ? "Unlike" : "Like"} ({like.likeCount})
          </button>
        ) : (
          <Link to="/login" className="rounded-md border border-slate-700 px-4 py-2 hover:bg-slate-800">
            Log in to like ({like.likeCount})
          </Link>
        )}
        {canEdit && (
          <Link
            to={`/posts/${post._id}/edit`}
            className="rounded-md bg-emerald-600 px-4 py-2 font-medium hover:bg-emerald-500"
          >
            Edit article
          </Link>
        )}
      </div>
    </article>
  );
}
