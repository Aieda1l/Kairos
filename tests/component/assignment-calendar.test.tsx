// @vitest-environment jsdom
import {render,screen,within} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {expect,it} from "vitest";
import {AssignmentCalendar} from "@/features/assignments/assignment-calendar";
import type {Assignment} from "@/lib/assignments/types";

function item(
  id:string,
  title:string,
  state:NonNullable<Assignment["submissionStatus"]>["state"]|null,
):Assignment{
  return {
    id,
    source:"canvas",
    externalId:id,
    courseId:"999",
    courseName:"CSE",
    title,
    releaseAt:null,
    dueAt:"2026-10-05T06:59:00Z",
    lateDueAt:null,
    status:"unknown",
    sourceStatusText:null,
    gradeScore:null,
    gradeMax:null,
    gradeDisplay:null,
    sourceUrl:null,
    sourceUpdatedAt:null,
    firstSeenAt:"",
    lastSeenAt:"",
    submissionStatus:state?{
      state,
      isLate:false,
      isMissing:false,
      submittedAt:state==="submitted"?"2026-10-05T05:00:00Z":null,
      checkedAt:"2026-10-04T23:00:00Z",
      extractorVersion:"canvas-api-v1",
    }:null,
  };
}

const items:Assignment[]=[
  item("1","Submitted HW","submitted"),
  item("2","Graded HW","graded"),
  item("3","Excused HW","excused"),
  item("4","Missing HW","not_submitted"),
  item("5","Unknown HW",null),
  {...item("6","No date",null),dueAt:null},
];

it("updates an open detail from current data and closes it when its assignment disappears",async()=>{
  const props={timeZone:"America/Los_Angeles",initialMonth:new Date("2026-10-01T12:00:00Z")};
  const view=render(<AssignmentCalendar {...props} assignments={items}/>);
  await userEvent.click(screen.getByRole("button",{name:/^View Submitted HW/}));
  view.rerender(<AssignmentCalendar {...props} assignments={[{...items[0],title:"Updated title"}]}/>);
  expect(screen.getByRole("dialog")).toHaveTextContent("Updated title");
  view.rerender(<AssignmentCalendar {...props} assignments={[]}/>);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  view.rerender(<AssignmentCalendar {...props} assignments={items}/>);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("places due assignments on the configured-timezone calendar day and excludes no-due items",async()=>{
  const user=userEvent.setup();
  render(<AssignmentCalendar assignments={items} timeZone="America/Los_Angeles" initialMonth={new Date("2026-10-01T12:00:00Z")}/>);
  expect(screen.getByRole("button",{name:/^View Submitted HW/})).toBeInTheDocument();
  expect(screen.queryByText("No date")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:/^View Submitted HW/}));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

it("color-codes calendar assignments and marks resolved work as complete",()=>{
  render(<AssignmentCalendar assignments={items} timeZone="America/Los_Angeles" initialMonth={new Date("2026-10-01T12:00:00Z")}/>);

  const submitted=screen.getByRole("button",{name:/^View Submitted HW.*Submitted/i});
  expect(submitted.className).toContain("--status-submitted");
  expect(submitted.className).toContain("line-through");

  const graded=screen.getByRole("button",{name:/^View Graded HW.*Graded/i});
  expect(graded.className).toContain("--status-graded");
  expect(graded.className).toContain("line-through");

  const excused=screen.getByRole("button",{name:/^View Excused HW.*Excused/i});
  expect(excused.className).toContain("--status-excused");
  expect(excused.className).toContain("line-through");

  const notSubmitted=screen.getByRole("button",{name:/^View Missing HW.*Not submitted/i});
  expect(notSubmitted.className).toContain("--status-not-submitted");
  expect(notSubmitted.className).not.toContain("line-through");

  const unavailable=screen.getByRole("button",{name:/^View Unknown HW.*Status unavailable/i});
  expect(unavailable.className).toContain("--status-unavailable");
});


it("uses Ed-native progress for calendar color and accessibility labels",()=>{
  const edBase:Assignment={
    ...item("ed-attempted","Ed attempted","unknown"),
    source:"ed",
    status:"pending",
    sourceStatusText:"attempted",
    submissionStatus:{
      state:"unknown",
      isLate:false,
      isMissing:false,
      submittedAt:null,
      checkedAt:"2026-10-04T23:00:00Z",
      extractorVersion:"ed-api-v1",
    },
  };
  const edCompleted:Assignment={
    ...edBase,
    id:"ed-completed",
    externalId:"ed-completed",
    title:"Ed completed",
    status:"submitted",
    sourceStatusText:"completed",
    submissionStatus:{...edBase.submissionStatus!,state:"submitted"},
  };

  render(<AssignmentCalendar assignments={[edBase,edCompleted]} timeZone="America/Los_Angeles" initialMonth={new Date("2026-10-01T12:00:00Z")}/>);

  const attempted=screen.getByRole("button",{name:/^View Ed attempted.*In progress/i});
  expect(attempted.className).toContain("--status-not-submitted");
  expect(attempted.className).not.toContain("--status-unavailable");
  expect(attempted.className).not.toContain("line-through");

  const completed=screen.getByRole("button",{name:/^View Ed completed.*Completed/i});
  expect(completed.className).toContain("--status-submitted");
  expect(completed.className).toContain("line-through");
});

it("groups midnight deadlines by the selected timezone",()=>{
  const props={assignments:[items[0]],initialMonth:new Date("2026-10-01T12:00:00Z")};
  const view=render(<AssignmentCalendar {...props} timeZone="America/Los_Angeles"/>);
  expect(screen.getByRole("button",{name:/View Submitted HW due 2026-10-04/})).toBeInTheDocument();
  view.rerender(<AssignmentCalendar {...props} timeZone="Asia/Tokyo"/>);
  expect(screen.getByRole("button",{name:/View Submitted HW due 2026-10-05/})).toBeInTheDocument();
});

it("keeps repeated local hours in timestamp order in the agenda",()=>{
  const early={...item("early","Early deadline",null),dueAt:"2026-11-01T08:30:00Z"};
  const late={...item("late","Late deadline",null),dueAt:"2026-11-01T09:30:00Z"};
  const {container}=render(<AssignmentCalendar assignments={[late,early]} timeZone="America/Los_Angeles" initialMonth={new Date("2026-11-01T12:00:00Z")}/>);
  const agenda=within(container.querySelector("[data-calendar-agenda]")!);
  expect(Array.from(container.querySelectorAll("[data-calendar-agenda] time")).map(time=>time.getAttribute("datetime"))).toEqual([early.dueAt,late.dueAt]);
  expect(agenda.getAllByText("Canvas")).toHaveLength(2);
  expect(agenda.getAllByText("CSE")).toHaveLength(2);
  expect(agenda.getAllByText("1:30 AM")).toHaveLength(2);
  expect(agenda.getByRole("button",{name:"Early deadline",exact:true}))
    .toHaveAccessibleDescription("November 1, 2026 Canvas CSE 1:30 AM Status unavailable");

  const desktopAssignment=screen.getByRole("button",{name:/^View Early deadline/});
  desktopAssignment.focus();
  expect(desktopAssignment).toHaveFocus();
});

it("filters the agenda by day and restores all dates",async()=>{
  const user=userEvent.setup();
  const longTitle="A complete assignment title that stays readable in the narrow month agenda";
  render(<AssignmentCalendar assignments={[{...items[0],title:longTitle}]} timeZone="America/Los_Angeles" initialMonth={new Date("2026-10-01T12:00:00Z")}/>);
  expect(screen.getByRole("button",{name:longTitle})).toHaveTextContent(longTitle);
  expect(screen.getByRole("button",{name:"October 4, 2026, 1 assignment"})).toHaveTextContent("1");
  await user.click(screen.getByRole("button",{name:"October 1, 2026"}));
  expect(screen.getByText("No deadlines on this date.")).toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:"All dates"}));
  await user.click(screen.getByRole("button",{name:longTitle}));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:"Close dialog"}));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
