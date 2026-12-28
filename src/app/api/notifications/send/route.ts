
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;

  if (
    !cronSecret ||
    request.headers.get("authorization") !== `Bearer ${cronSecret}`
  ) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!supabaseUrl || !supabaseKey || !publicKey || !privateKey || !subject) {
    return NextResponse.json(
      { error: "Server environment variables are missing." },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  webpush.setVapidDetails(subject, publicKey, privateKey);

  const now = Date.now();
  const oneDayStart = new Date(now + 23 * 60 * 60 * 1000);
  const oneDayEnd = new Date(now + 24 * 60 * 60 * 1000);

  const { data: tasks, error } = await supabase
    .from("tasks")
    .select("id, user_id, title, due_date")
    .eq("completed", false)
    .not("due_date", "is", null)
    .lte("due_date", oneDayEnd.toISOString());

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  let sent = 0;
  let skipped = 0;
  const failures: string[] = [];

  for (const task of tasks ?? []) {
    const dueTime = new Date(task.due_date).getTime();

    let reminderType: "one_day_before" | "due" | null = null;

    if (dueTime > now && dueTime >= oneDayStart.getTime()) {
      reminderType = "one_day_before";
    } else if (dueTime <= now) {
      reminderType = "due";
    }

    if (!reminderType) {
      continue;
    }

    const { data: existing } = await supabase
      .from("reminder_logs")
      .select("id")
      .eq("task_id", task.id)
      .eq("reminder_type", reminderType)
      .maybeSingle();

    if (existing) {
      skipped++;
      continue;
    }

    const { data: savedSubscription } = await supabase
      .from("push_subscriptions")
      .select("subscription")
      .eq("user_id", task.user_id)
      .maybeSingle();

    if (!savedSubscription?.subscription) {
      skipped++;
      continue;
    }

    const { data: log, error: logError } = await supabase
      .from("reminder_logs")
      .insert({
        task_id: task.id,
        user_id: task.user_id,
        reminder_type: reminderType,
      })
      .select("id")
      .single();

    if (logError || !log) {
      skipped++;
      continue;
    }

    try {
      await webpush.sendNotification(
        savedSubscription.subscription as webpush.PushSubscription,
        JSON.stringify({
          title: "MyDay Reminder",
          body:
            reminderType === "one_day_before"
              ? `Your task "${task.title}" is due in about one day.`
              : `Your task "${task.title}" is due now.`,
          url: "/",
        })
      );

      sent++;
    } catch (pushError) {
      await supabase
        .from("reminder_logs")
        .delete()
        .eq("id", log.id);

      const statusCode =
        typeof pushError === "object" &&
        pushError !== null &&
        "statusCode" in pushError
          ? Number(pushError.statusCode)
          : 0;

      if (statusCode === 404 || statusCode === 410) {
        await supabase
          .from("push_subscriptions")
          .delete()
          .eq("user_id", task.user_id);
      }

      failures.push(task.id);
    }
  }

  return NextResponse.json({
    success: true,
    sent,
    skipped,
    failures,
  });
}
