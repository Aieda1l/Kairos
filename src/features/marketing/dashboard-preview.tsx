import { Surface } from "@/components/ui/surface";

const groups = [
  { label: "Today", assignments: [
    { title: "Problem set", source: "Gradescope", due: "4:00 PM" },
    { title: "Quiz preparation", source: "Canvas", due: "11:59 PM" },
  ] },
  { label: "Tomorrow", assignments: [
    { title: "Reading check", source: "Ed", due: "9:00 AM" },
  ] },
];

export function DashboardPreview() {
  return (
    <section aria-labelledby="sample-dashboard" className="sample-frame">
      <p id="sample-dashboard">Sample dashboard</p>
      <Surface className="sample-board">
        <div className="sample-heading">
          <h2>Upcoming</h2>
          <span>Pacific time</span>
        </div>
        {groups.map(({ label, assignments }) => (
          <div className="sample-group" key={label}>
            <h3>{label}</h3>
            <ul>
              {assignments.map(({ title, source, due }) => (
                <li key={title}>
                  <strong>{title}</strong>
                  <span className="sample-source" data-provider={source}>{source}</span>
                  <span className="sample-due">{due}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Surface>
    </section>
  );
}
