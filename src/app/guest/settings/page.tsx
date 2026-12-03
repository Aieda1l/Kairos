import type {Metadata} from "next";
import {GuestSettings} from "@/features/guest/guest-settings";
export const metadata:Metadata={title:"Settings — Kairos Guest"};

export default function GuestSettingsPage(){return <GuestSettings/>;}
