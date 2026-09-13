"use client";
import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Edit3,
  GraduationCap,
  Search,
} from "lucide-react";
import { useTracker } from "../provider";
import { addDays, formatDate, today } from "@/lib/dates";
import { epsStats } from "@/lib/analytics";
import { CheckMark, Panel, Stat } from "../primitives";
import { Button } from "../ui/button";
import type { Video } from "@/lib/types";
import { Modal } from "./shared";

export function EPSView() {
  const { state, date, save } = useTracker();
  const [category, setCategory] = useState("All videos"),
    [search, setSearch] = useState(""),
    [editing, setEditing] = useState<Video | null>(null),
    [status, setStatus] = useState("all");
  const stats = epsStats(state, today()),
    todayCount = state.videos.filter((v) => v.completedDate === date).length;
  return (
    <>
      <div className="summary-grid five">
        <Stat
          label="Videos completed"
          value={
            <>
              {stats.count}
              <small> / 70</small>
            </>
          }
          detail={`${stats.percentage}% of the program`}
        />
        <Stat
          label="Learning hours"
          value={`${stats.hours}h`}
          detail="Approximately 2h per video"
        />
        <Stat
          label="Remaining"
          value={stats.remaining}
          detail={`${todayCount} / 2 logged for selected day`}
        />
        <Stat
          label="Estimated finish"
          value={stats.forecast ? formatDate(stats.forecast) : "—"}
          detail={
            stats.pace
              ? `${stats.pace.toFixed(1)} videos / day`
              : "Your pace appears after logging"
          }
        />
        <Stat
          label="Required pace to Day 35"
          value={
            stats.required === null
              ? "Deadline passed"
              : `${stats.required.toFixed(1)} / day`
          }
          detail={
            stats.required !== null && stats.required > 2
              ? "Above daily cap: continue at 2/day"
              : stats.status
          }
        />
      </div>
      {stats.count === 70 ? (
        <div className="completion-banner">
          <CheckCircle2 size={32} />
          <div>
            <h2>EPS PROGRAM COMPLETED</h2>
            <p>
              70 lessons. Approximately 140 hours invested. Your daily EPS
              obligation is complete.
            </p>
          </div>
        </div>
      ) : (
        <div className="insight-banner">
          <GraduationCap size={23} />
          <div>
            <strong>One mission. Seventy lessons.</strong>
            <p>
              28 videos in Foundation + 42 in Build = the full program by Day
              35. If you need longer, EPS stays available in Performance.
            </p>
          </div>
        </div>
      )}
      <Panel
        title="Your learning library"
        kicker="60 EPS + 10 SCIENCE EDUCATION"
      >
        <div className="library-toolbar">
          <div className="segmented">
            {["All videos", "EPS", "Science Education"].map((c) => (
              <button
                className={category === c ? "selected" : ""}
                key={c}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <label className="search-input">
            <Search size={15} />
            <input
              aria-label="Search videos"
              placeholder="Search lessons…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Completion filter"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="pending">To complete</option>
            <option value="done">Completed</option>
          </select>
        </div>
        <div className="video-list">
          {state.videos
            .filter(
              (v) =>
                (category === "All videos" || v.category === category) &&
                v.title.toLowerCase().includes(search.toLowerCase()) &&
                (status === "all" ||
                  (status === "done" ? v.completedDate : !v.completedDate)),
            )
            .map((v) => (
              <div
                className={`video-row ${v.completedDate ? "complete" : ""}`}
                key={v.id}
              >
                <button
                  aria-label={`${v.completedDate ? "Undo" : "Complete"} ${v.title}`}
                  disabled={
                    !v.completedDate && (date > today() || todayCount >= 2)
                  }
                  onClick={() =>
                    save(
                      {
                        type: "video",
                        id: v.id,
                        completedDate: v.completedDate ? null : date,
                      },
                      (s) => ({
                        ...s,
                        videos: s.videos.map((x) =>
                          x.id === v.id
                            ? {
                                ...x,
                                completedDate: v.completedDate ? null : date,
                              }
                            : x,
                        ),
                      }),
                    )
                  }
                >
                  <CheckMark checked={!!v.completedDate} />
                </button>
                <span className="video-number">
                  {String(v.number).padStart(2, "0")}
                </span>
                <div>
                  <strong>{v.title}</strong>
                  <small>
                    {v.category}
                    {v.notes && " · Has notes"}
                  </small>
                </div>
                <span className="video-duration">
                  <Clock size={12} />
                  ~2 hours
                </span>
                <span className="small-muted">
                  {v.completedDate
                    ? formatDate(v.completedDate)
                    : "Not started"}
                </span>
                <button
                  className="icon-button"
                  aria-label={`Edit ${v.title}`}
                  onClick={() => setEditing(v)}
                >
                  <Edit3 size={14} />
                </button>
              </div>
            ))}
        </div>
      </Panel>
      {editing && (
        <VideoEditor video={editing} close={() => setEditing(null)} />
      )}
    </>
  );
}

function VideoEditor({ video, close }: { video: Video; close: () => void }) {
  const { save, state } = useTracker();
  const [title, setTitle] = useState(video.title),
    [notes, setNotes] = useState(video.notes),
    [date, setDate] = useState(video.completedDate ?? "");
  return (
    <Modal title={`Edit lesson ${video.number}`} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await save({
              type: "video",
              id: video.id,
              title,
              notes,
              completedDate: date || null,
            })
          )
            close();
        }}
      >
        <label>
          Title
          <input
            value={title}
            maxLength={300}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </label>
        <label>
          Completion date (empty = unfinished)
          <input
            type="date"
            value={date}
            min={state.settings.startDate}
            max={
              today() < addDays(state.settings.startDate, 59)
                ? today()
                : addDays(state.settings.startDate, 59)
            }
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          Notes
          <textarea
            value={notes}
            maxLength={10000}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        <Button type="submit">Save lesson</Button>
      </form>
    </Modal>
  );
}
