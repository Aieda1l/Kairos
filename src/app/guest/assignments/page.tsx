import type {Metadata} from "next";
import {GuestViews} from "@/features/guest/guest-views";
export const metadata:Metadata={title:"Assignments — Kairos Guest"};

export default function GuestAssignmentsPage(){return <GuestViews view="assignments"/>;}
