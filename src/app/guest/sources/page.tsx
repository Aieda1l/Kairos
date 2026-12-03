import type {Metadata} from "next";
import {GuestViews} from "@/features/guest/guest-views";
export const metadata:Metadata={title:"Sources — Kairos Guest"};

export default function GuestSourcesPage(){return <GuestViews view="sources"/>;}
