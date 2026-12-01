import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import Alert from "../components/common/Alert.jsx";
import Loader from "../components/common/Loader.jsx";
import useAuth from "../hooks/useAuth.js";
import { fetchLikeSummary, fetchPost, likePost, unlikePost } from "../services/postService.js";
import {
  addBookmark,
  removeBookmark,
  fetchComments,
  createComment,
  updateComment,
  deleteComment,
  submitReport,
} from "../services/communityService.js";
import parseApiError from "../utils/parseApiError.js";

export default function PostDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [like, setLike] = useState({ liked: false, likeCount: 0 });
  const [bookmarked, setBookmarked] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [commentError, setCommentError] = useState("");
  const [reportReason, setReportReason] = useState("");
  const [reportFeedback, setReportFeedback] = useState("");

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
        const commentPage = await fetchComments(loadedPost._id, { limit: 50 });
        if (!ignore) setComments(commentPage.comments || []);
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

  const toggleBookmark = async () => {
    if (!post) return;
    try {
      const result = bookmarked ? await removeBookmark(post._id) : await addBookmark(post._id);
      setBookmarked(result.bookmarked);
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  const submitComment = async (event) => {
    event.preventDefault();
    if (!post || !commentText.trim()) return;
    setCommentError("");
    try {
      const comment = await createComment(post._id, {
        content: commentText.trim(),
        parentCommentId: replyTo?._id || null,
      });
      setComments((current) => [...current, comment]);
      setCommentText("");
      setReplyTo(null);
    } catch (err) {
      setCommentError(parseApiError(err).message);
    }
  };

  const editComment = async (comment) => {
    const content = window.prompt("Edit comment", comment.content);
    if (content === null || !content.trim()) return;
    try {
      const updated = await updateComment(post._id, comment._id, content.trim());
      setComments((current) => current.map((item) => item._id === comment._id ? updated : item));
    } catch (err) {
      setCommentError(parseApiError(err).message);
    }
  };

  const removeComment = async (comment) => {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await deleteComment(post._id, comment._id);
      setComments((current) => current.filter((item) => item._id !== comment._id));
    } catch (err) {
      setCommentError(parseApiError(err).message);
    }
  };

  const reportPost = async (event) => {
    event.preventDefault();
    setReportFeedback("");
    try {
      await submitReport({ targetType: "post", targetId: post._id, reason: reportReason.trim() });
      setReportReason("");
      setReportFeedback("Report submitted.");
    } catch (err) {
      setReportFeedback(parseApiError(err).message);
    }
  };

  if (loading) return <Loader label="Loading article..." />;
  if (error) return <Alert>{error}</Alert>;
  if (!post) return null;

  const canEdit = Boolean(user && post.author && String(user._id) === String(post.author._id));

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
        {user && (
          <button type="button" onClick={toggleBookmark} className="rounded-md border border-slate-700 px-4 py-2 hover:bg-slate-800">
            {bookmarked ? "Remove bookmark" : "Bookmark"}
          </button>
        )}
      </div>

      <section className="mt-10 border-t border-slate-800 pt-8">
        <h2 className="text-2xl font-bold">Discussion</h2>
        <div className="mt-5"><Alert>{commentError}</Alert></div>
        {user ? (
          <form onSubmit={submitComment} className="mt-4">
            {replyTo && (
              <p className="mb-2 text-sm text-slate-400">
                Replying to {replyTo.author?.username || "comment"}
                <button type="button" onClick={() => setReplyTo(null)} className="ml-2 text-emerald-400">Cancel</button>
              </p>
            )}
            <textarea value={commentText} onChange={(event) => setCommentText(event.target.value)} rows={4} maxLength={5000} placeholder="Add to the discussion..." className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2" />
            <button type="submit" disabled={!commentText.trim()} className="mt-3 rounded-md bg-emerald-600 px-4 py-2 font-medium disabled:opacity-50">
              {replyTo ? "Post reply" : "Post comment"}
            </button>
          </form>
        ) : (
          <Link to="/login" className="mt-4 inline-block text-emerald-400 hover:underline">Log in to join the discussion</Link>
        )}
        {comments.length === 0 ? (
          <p className="mt-6 text-slate-400">No comments yet.</p>
        ) : (
          <div className="mt-6 grid gap-3">
            {comments.map((comment) => {
              const ownsComment = user && String(user._id) === String(comment.author?._id);
              const canManage = ownsComment || canEdit || user?.role === "admin";
              return (
                <article key={comment._id} className="rounded-lg border border-slate-800 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-emerald-400">{comment.author?.username || "Unknown user"}</span>
                    <time className="text-xs text-slate-500">{comment.createdAt ? new Date(comment.createdAt).toLocaleString() : ""}</time>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-slate-200">{comment.content}</p>
                  {comment.parent && <p className="mt-2 text-xs text-slate-500">Reply</p>}
                  {user && (
                    <div className="mt-3 flex gap-3 text-xs">
                      <button type="button" onClick={() => setReplyTo(comment)} className="text-slate-400 hover:text-white">Reply</button>
                      {ownsComment && <button type="button" onClick={() => editComment(comment)} className="text-slate-400 hover:text-white">Edit</button>}
                      {canManage && <button type="button" onClick={() => removeComment(comment)} className="text-red-300 hover:text-red-200">Delete</button>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {user && (
        <section className="mt-10 border-t border-slate-800 pt-8">
          <h2 className="text-xl font-bold">Report this article</h2>
          <form onSubmit={reportPost} className="mt-3">
            <textarea value={reportReason} onChange={(event) => setReportReason(event.target.value)} minLength={5} maxLength={1000} required rows={3} placeholder="Describe the issue" className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2" />
            <button type="submit" disabled={reportReason.trim().length < 5} className="mt-3 rounded-md border border-amber-800 px-4 py-2 text-amber-300 hover:bg-amber-950/30 disabled:opacity-50">Submit report</button>
            {reportFeedback && <p className="mt-3 text-sm text-slate-300">{reportFeedback}</p>}
          </form>
        </section>
      )}
    </article>
  );
}
