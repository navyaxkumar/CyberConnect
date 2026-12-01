import { useEffect, useState } from "react";
import Alert from "../components/common/Alert.jsx";
import Loader from "../components/common/Loader.jsx";
import {
  fetchAdminReports,
  updateAdminReport,
  adminDeletePost,
  adminDeleteComment,
} from "../services/communityService.js";
import parseApiError from "../utils/parseApiError.js";

export default function Moderation() {
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchAdminReports({ status, limit: 50 });
      setReports(result.reports || []);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [status]);

  const updateStatus = async (reportId, nextStatus) => {
    try {
      await updateAdminReport(reportId, nextStatus);
      setReports((current) => current.filter((report) => report._id !== reportId));
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  const removeTarget = async (report) => {
    if (!window.confirm("Remove this reported content?")) return;
    try {
      if (report.targetType === "post") await adminDeletePost(report.targetId);
      if (report.targetType === "comment") await adminDeleteComment(report.targetId);
      await updateAdminReport(report._id, "actioned");
      setReports((current) => current.filter((item) => item._id !== report._id));
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Moderation</h1>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2">
          <option value="pending">Pending</option>
          <option value="reviewed">Reviewed</option>
          <option value="dismissed">Dismissed</option>
          <option value="actioned">Actioned</option>
        </select>
      </div>
      <div className="mt-6"><Alert>{error}</Alert></div>
      {loading ? <Loader label="Loading reports..." /> : reports.length === 0 ? (
        <p className="mt-8 text-slate-400">No reports in this status.</p>
      ) : (
        <div className="mt-6 grid gap-4">
          {reports.map((report) => (
            <article key={report._id} className="rounded-lg border border-slate-800 p-5">
              <div className="flex flex-wrap justify-between gap-3">
                <p className="text-sm uppercase tracking-wide text-amber-300">{report.targetType} report</p>
                <p className="text-sm text-slate-400">By {report.reporter?.username || "unknown"}</p>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-slate-200">{report.reason}</p>
              {report.targetSummary?.title && <p className="mt-2 text-sm text-slate-400">Target: {report.targetSummary.title}</p>}
              {status === "pending" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => updateStatus(report._id, "reviewed")} className="rounded-md border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800">Reviewed</button>
                  <button type="button" onClick={() => updateStatus(report._id, "dismissed")} className="rounded-md border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800">Dismiss</button>
                  <button type="button" onClick={() => removeTarget(report)} className="rounded-md border border-red-800 px-3 py-2 text-sm text-red-300 hover:bg-red-950/40">Remove content</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
