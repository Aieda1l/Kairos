import type {Metadata} from "next";
import {GuestViews} from "@/features/guest/guest-views";
export const metadata:Metadata={title:"Upcoming — Kairos Guest"};

export default function GuestUpcomingPage(){return <GuestViews view="upcoming"/>;}
