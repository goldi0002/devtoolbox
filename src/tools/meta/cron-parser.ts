import { lazy } from 'react'
import { ToolMeta } from '../tool-meta'

export const CRON_PARSER_META: ToolMeta = {
  slug: 'cron-parser',
  name: 'Cron Expression Parser',
  category: 'data-tools',
  tag: 'Cron Parser',
  description: 'Parse, explain, and calculate execution times for 5-part cron expressions.',
  keywords: ['cron', 'schedule', 'parser', 'unix', 'timer', 'automation', 'cronjob', 'validator'],
  status: 'stable',
  featured: true,
  isNew: true,
  toolComponent: lazy(() => import('../../components/tools/data-tools/CronParser')),
  about: {
    summary: 'The Cron Expression Parser converts crontab syntax into human-readable plain language and predicts the next upcoming execution timestamps.',
    useCases: [
      'Verifying background job and cron task execution schedules.',
      'Translating complex cron expressions for non-technical team members.',
      'Debugging unexpected trigger timings in scheduled cloud functions or server scripts.'
    ],
    features: [
      'Explains minute, hour, day-of-month, month, and day-of-week fields in plain English.',
      'Lists the next 10 runs with weekday, date, time and relative time, in UTC or your local time zone.',
      'Highlights the exact field that is invalid and explains why.',
      'Includes quick-select presets for common scheduling patterns.'
    ],
    tip: 'Click a preset chip to load a common schedule, then edit it and watch the five field boxes and the next runs update.'
  },
  seo: {
    title: 'Cron Expression Parser: Free Online Cron Explainer | ToolBox4Devs',
    description: 'Paste a cron expression to get a plain-English explanation and the next 10 run times in UTC or local time. Invalid fields are highlighted with the reason why.',
  },
  guide: {
    sections: [
      {
        "heading": "Cron syntax: what do the five fields mean?",
        "paragraphs": [
          "A standard crontab line has five fields separated by spaces: minute, hour, day of month, month and day of week. Each field takes a number, a list (`1,15`), a range (`1-5`), a step (`*/10` or `0-30/5`) or `*` for every value. Months and weekdays also accept names such as `JAN` or `MON`, and the macros `@yearly`, `@monthly`, `@weekly`, `@daily` and `@hourly` are understood.",
          "One rule surprises many people: when both day of month and day of week are restricted, the job runs when **either** matches. `0 9 1-7 * 1` runs at 09:00 on each of the first seven days and on every Monday, not only on the first Monday. Quartz extensions such as L, W and # are not part of standard cron and are reported as errors. To build an expression from choices instead, use the [Cron Expression Generator](/cron-generator)."
        ],
        "table": {
          "head": [
            "Field",
            "Allowed values",
            "Example"
          ],
          "rows": [
            [
              "Minute",
              "0–59",
              "*/15 = every 15 minutes"
            ],
            [
              "Hour",
              "0–23",
              "9-17 = 09:00 to 17:59"
            ],
            [
              "Day of month",
              "1–31",
              "1 = the first of the month"
            ],
            [
              "Month",
              "1–12 or JAN–DEC",
              "1,7 = January and July"
            ],
            [
              "Day of week",
              "0–7 or SUN–SAT (0 and 7 are Sunday)",
              "1-5 = Monday to Friday"
            ]
          ]
        }
      }
    ],
    "steps": [
      {
        "name": "Enter a cron expression",
        "text": "Type a 5-field expression (minute, hour, day of month, month, day of week) or a macro such as @daily."
      },
      {
        "name": "Or start from a preset",
        "text": "Click a preset like \"Every 5 minutes\" or \"Daily at 9:00 AM\" and adjust it."
      },
      {
        "name": "Read the plain-English schedule",
        "text": "The expression is translated field by field into a sentence."
      },
      {
        "name": "Check the next run times",
        "text": "The next 10 scheduled runs are listed in UTC by default; switch to Local to see them in your own time zone."
      }
    ],
    "faqs": [
      {
        "question": "What do the five cron fields mean?",
        "answer": "In order: minute (0-59), hour (0-23), day of month (1-31), month (1-12) and day of week (0-6, where 0 is Sunday)."
      },
      {
        "question": "What does */15 mean in cron?",
        "answer": "A step value. */15 in the minute field means every 15th minute: 0, 15, 30 and 45. A range with a step, such as 9-17/2, steps through that range only."
      },
      {
        "question": "What happens when both day of month and day of week are set?",
        "answer": "In standard cron the job runs when either one matches, not both. For example, 0 0 1 * 1 runs on the 1st of the month and also on every Monday."
      },
      {
        "question": "Which time zone does cron use?",
        "answer": "The time zone of the server or scheduler running it. Many cloud schedulers default to UTC, which is why this tool defaults to UTC (you can switch to your local time zone)."
      }
    ],
    "example": {
      "title": "Explain a schedule that runs during working hours.",
      "input": "*/15 9-17 * * 1-5",
      "output": "Runs every 15 minutes, from 9 through 17, every day of month, every month, and from Mon through Fri.",
      "inputLabel": "Cron expression",
      "outputLabel": "Meaning"
    }
  },
}
