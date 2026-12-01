import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Loader from "../components/common/Loader.jsx";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import { createPost, deletePost, fetchPostById, updatePost } from "../services/postService.js";
import parseApiError from "../utils/parseApiError.js";

const emptyForm = {
  title: "",
  excerpt: "",
  category: "general",
  tags: "",
  content: "",
  status: "draft",
};

export default function PostEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(Boolean(id));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!id) return;
    let ignore = false;
    fetchPostById(id)
      .then((post) => {
        if (ignore) return;
        setForm({
          title: post.title,
          excerpt: post.excerpt || "",
          category: post.category || "general",
          tags: (post.tags || []).join(", "),
          content: post.content,
          status: post.status,
        });
      })
      .catch((err) => setError(parseApiError(err).message))
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [id]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  };

  const validate = () => {
    const errors = {};
    if (form.title.trim().length < 3) errors.title = "Title must be at least 3 characters.";
    if (!form.content.trim()) errors.content = "Content is required.";
    return errors;
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const errors = validate();
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      title: form.title.trim(),
      excerpt: form.excerpt.trim(),
      category: form.category.trim() || "general",
      tags: form.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      content: form.content,
      status: form.status,
    };

    setSubmitting(true);
    try {
      const saved = id ? await updatePost(id, payload) : await createPost(payload);
      navigate(`/posts/${saved.slug}`);
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.message);
      setFieldErrors(parsed.fields);
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async () => {
    if (!id || !window.confirm("Delete this article?")) return;
    setSubmitting(true);
    try {
      await deletePost(id);
      navigate("/");
    } catch (err) {
      setError(parseApiError(err).message);
      setSubmitting(false);
    }
  };

  if (loading) return <Loader label="Loading article..." />;

  return (
    <section className="mx-auto max-w-5xl">
      <h1 className="mb-6 text-3xl font-bold">{id ? "Edit article" : "Write an article"}</h1>
      <Alert>{error}</Alert>
      <form onSubmit={submit} noValidate>
        <div className="grid gap-6 md:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <div>
              <label htmlFor="post-title" className="mb-1 block text-sm">Title</label>
              <input id="post-title" name="title" value={form.title} onChange={handleChange} className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2" />
              {fieldErrors.title && <p className="mt-1 text-sm text-red-300">{fieldErrors.title}</p>}
            </div>
            <div>
              <label htmlFor="post-excerpt" className="mb-1 block text-sm">Excerpt</label>
              <textarea id="post-excerpt" name="excerpt" value={form.excerpt} onChange={handleChange} maxLength={500} rows={3} className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="post-content" className="mb-1 block text-sm">Markdown content</label>
              <textarea id="post-content" name="content" value={form.content} onChange={handleChange} rows={18} className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm" />
              {fieldErrors.content && <p className="mt-1 text-sm text-red-300">{fieldErrors.content}</p>}
            </div>
          </div>
          <aside className="space-y-4">
            <div>
              <label htmlFor="post-category" className="mb-1 block text-sm">Category</label>
              <input id="post-category" name="category" value={form.category} onChange={handleChange} className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="post-tags" className="mb-1 block text-sm">Tags (comma separated)</label>
              <input id="post-tags" name="tags" value={form.tags} onChange={handleChange} className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="post-status" className="mb-1 block text-sm">Status</label>
              <select id="post-status" name="status" value={form.status} onChange={handleChange} className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2">
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
            <div>
              <p className="mb-2 text-sm text-slate-400">Preview</p>
              <div className="max-h-[360px] overflow-auto rounded-md border border-slate-800 bg-slate-900 p-4">
                <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{form.content}</ReactMarkdown>
              </div>
            </div>
          </aside>
        </div>
        <div className="mt-6 flex gap-3">
          <button type="submit" disabled={submitting} className="rounded-md bg-emerald-600 px-4 py-2 font-medium hover:bg-emerald-500 disabled:opacity-60">
            {submitting ? "Saving..." : id ? "Save changes" : "Create article"}
          </button>
          {id && (
            <button type="button" disabled={submitting} onClick={remove} className="rounded-md border border-red-800 px-4 py-2 text-red-300 hover:bg-red-950/40 disabled:opacity-60">
              Delete
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
