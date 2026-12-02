import type {Metadata} from "next";
import {GuestViews} from "@/features/guest/guest-views";
export const metadata:Metadata={title:"Calendar — Kairos Guest"};

export default function GuestCalendarPage(){return <GuestViews view="calendar"/>;}
