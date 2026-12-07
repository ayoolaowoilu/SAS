"use client";

interface ShareAttendanceProps {
  code: string;
  onShared: (message: string) => void;
  onError: (message: string) => void;
}

export default function ShareAttendance({ code, onShared, onError }: ShareAttendanceProps) {
  async function shareLink() {
    const url = `${window.location.origin}/session/${encodeURIComponent(code)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Attendance check-in", text: "Join this attendance sheet", url });
        onShared("Attendance link shared.");
        return;
      } catch (error) {
        if (error && typeof error === "object" && "name" in error && error.name === "AbortError") return;
        console.error("[Attendance] Could not open share sheet:", error);
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      onShared("Attendance link copied.");
    } catch (error) {
      console.error("[Attendance] Could not copy attendance link:", error);
      onError("Could not share or copy the link. Copy it from your browser address bar.");
    }
  }

  return (
    <button type="button" className="button button-secondary button-small" onClick={shareLink}>
      Share link
    </button>
  );
}
