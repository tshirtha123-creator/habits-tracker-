"use client";
import {
  BookOpen,
  Check,
  ChevronRight,
  Code2,
  Dumbbell,
  Flame,
  GraduationCap,
  Heart,
  Layers,
  Moon,
  ShieldCheck,
  Sunrise,
  Wallet,
  Wind,
} from "lucide-react";
import type { HabitId } from "@/lib/types";
export const habitIcons = {
  prayer: Heart,
  istighfar: Wind,
  selfControl: ShieldCheck,
  sleep: Moon,
  eps: GraduationCap,
  spanish: GraduationCap,
  english: GraduationCap,
  dataScience: GraduationCap,
  quran: BookOpen,
  wake: Sunrise,
  product: Layers,
  sport: Dumbbell,
  coursera: GraduationCap,
  web: Code2,
  accounting: Wallet,
};
export function HabitIcon({ id, color }: { id: HabitId; color?: string }) {
  const Icon = habitIcons[id];
  return (
    <span className="habit-icon" style={{ color, background: `${color}12` }}>
      <Icon size={18} strokeWidth={1.7} />
    </span>
  );
}
export function Ring({
  value,
  size = 70,
  color = "#35d3a0",
  children,
}: {
  value: number;
  size?: number;
  color?: string;
  children?: React.ReactNode;
}) {
  const radius = 30,
    circumference = 2 * Math.PI * radius;
  return (
    <div className="progress-ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 72 72" aria-hidden="true">
        <circle className="ring-track" cx="36" cy="36" r={radius} />
        <circle
          cx="36"
          cy="36"
          r={radius}
          stroke={color}
          strokeDasharray={circumference}
          strokeDashoffset={
            circumference * (1 - Math.max(0, Math.min(100, value)) / 100)
          }
          strokeLinecap="round"
          transform="rotate(-90 36 36)"
        />
      </svg>
      <div className="ring-content">
        {children ?? (
          <>
            <strong>{Math.round(value)}</strong>
            <small>%</small>
          </>
        )}
      </div>
    </div>
  );
}
export function Progress({
  value,
  color = "#35d3a0",
  className = "",
}: {
  value: number;
  color?: string;
  className?: string;
}) {
  return (
    <div
      className={`progress ${className}`}
      role="progressbar"
      aria-label="Progress"
      aria-valuenow={Math.round(Math.min(100, Math.max(0, value)))}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span
        style={{
          width: `${Math.min(100, Math.max(0, value))}%`,
          background: color,
        }}
      />
    </div>
  );
}
export function Panel({
  title,
  kicker,
  action,
  children,
  className = "",
}: {
  title?: string;
  kicker?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <header className="panel-heading">
          <div>
            {kicker && <span className="eyebrow">{kicker}</span>}
            <h2>{title}</h2>
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
export function Empty({
  title,
  description,
  icon: Icon = Flame,
}: {
  title: string;
  description: string;
  icon?: typeof Flame;
}) {
  return (
    <div className="empty-state">
      <Icon size={26} strokeWidth={1.3} />
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}
export function ArrowLink({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="text-link" onClick={onClick}>
      {children}
      <ChevronRight size={14} />
    </button>
  );
}
export function CheckMark({ checked }: { checked: boolean }) {
  return (
    <span className={`check-mark ${checked ? "checked" : ""}`}>
      {checked && <Check size={12} strokeWidth={3} />}
    </span>
  );
}
export function Stat({
  label,
  value,
  detail,
}: {
  label: string;
  value: React.ReactNode;
  detail?: string;
}) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
