import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const CRON_GENERATOR_META: ToolMeta = {
  slug: 'cron-generator',
  name: 'Cron Expression Generator',
  description: 'Build cron scheduling expressions with interactive controls, presets, and human-readable descriptions.',
  category: 'data-tools',
  tag: 'cron',
  keywords: ['cron', 'generator', 'schedule', 'crontab', 'timer', 'automation', 'build', 'create'],
  status: 'stable',
  featured: false,
  isNew: true,
  complexity: 'simple',
  guide: {
    sections: [
      {
        "heading": "Common cron expressions",
        "paragraphs": [
          "These are the schedules people look up most. Copy one into your crontab, CI configuration or scheduler, or load it into the generator above and adjust it. Cron uses the server's time zone unless your scheduler says otherwise; GitHub Actions schedules, for example, always run in UTC.",
          "To see the next run times of any expression, paste it into the [Cron Expression Parser](/cron-parser)."
        ],
        "table": {
          "head": [
            "Schedule",
            "Cron expression"
          ],
          "rows": [
            [
              "Every minute",
              "* * * * *"
            ],
            [
              "Every 5 minutes",
              "*/5 * * * *"
            ],
            [
              "Every 15 minutes",
              "*/15 * * * *"
            ],
            [
              "Every hour, on the hour",
              "0 * * * *"
            ],
            [
              "Every 6 hours",
              "0 */6 * * *"
            ],
            [
              "Every day at midnight",
              "0 0 * * *"
            ],
            [
              "Every day at 02:30",
              "30 2 * * *"
            ],
            [
              "Weekdays at 09:00",
              "0 9 * * 1-5"
            ],
            [
              "Every Sunday at 03:00",
              "0 3 * * 0"
            ],
            [
              "First day of every month at midnight",
              "0 0 1 * *"
            ],
            [
              "Every 1 January at midnight",
              "0 0 1 1 *"
            ]
          ]
        }
      }
    ],
    "steps": [
      {
        "name": "Start from a preset",
        "text": "Pick an entry under Quick Presets, or set the fields under Build Expression."
      },
      {
        "name": "Adjust the fields",
        "text": "Change the minute, hour, day of month, month and day of week to match your schedule."
      },
      {
        "name": "Read the description",
        "text": "The plain-English description confirms when the expression runs."
      },
      {
        "name": "Copy the expression",
        "text": "Copy the Generated Expression into your crontab or scheduler configuration."
      }
    ],
    "faqs": [
      {
        "question": "What format does it use?",
        "answer": "Standard five-field cron: minute, hour, day of month, month and day of week, separated by spaces."
      },
      {
        "question": "Can I type my own expression?",
        "answer": "Yes. Use the field under Or type a custom expression, and the description updates for that expression."
      },
      {
        "question": "What if my expression has the wrong number of fields?",
        "answer": "The description reads 'Invalid expression — must have exactly 5 fields' until the expression has five fields."
      },
      {
        "question": "Does the tool run my schedule?",
        "answer": "No. It only builds and describes the expression. Your cron daemon or scheduler runs the job."
      }
    ],
    "example": {
      "title": "Describe a schedule that runs at 9 AM on Mondays.",
      "input": "0 9 * * 1",
      "output": "Runs at minute 0, at hour 9, on Monday",
      "inputLabel": "Cron expression",
      "outputLabel": "Description"
    }
  },
  addedAt: '2026-08-23',
  toolComponent: lazy(() => import('../../components/tools/data-tools/CronGenerator')),
  about: {
    summary:
      'Cron Expression Generator helps you build 5-part cron scheduling expressions using interactive UI controls. Select minute, hour, day-of-month, month, and day-of-week fields visually or type custom values. Get instant human-readable descriptions and field-by-field breakdowns.',
    useCases: [
      'Building cron schedules for background jobs and task schedulers',
      'Learning cron syntax by experimenting with field values',
      'Creating CI/CD pipeline schedules and deployment triggers',
      'Setting up recurring database maintenance or backup tasks',
      'Debugging existing cron expressions by modifying individual fields',
    ],
    features: [
      'Interactive field-by-field controls for each cron parameter',
      '14+ quick-select presets for common scheduling patterns',
      'Weekday and weekend shortcuts for day-of-week selection',
      'Custom expression input with automatic description parsing',
      'Colored field breakdown showing each part of the expression',
    ],
    tip: 'Pair this with the Cron Parser tool to both generate and validate cron expressions in a complete workflow.',
  },
  seo: {
    title: 'Cron Expression Generator: Free Online Crontab Builder | ToolBox4Devs',
    description: 'Build a cron expression with simple controls for minutes, hours, days, months and weekdays, or start from 14+ presets, and read it back in plain English.',
    extraKeywords: [
      'cron generator', 'crontab builder', 'cron expression builder', 'create cron schedule',
      'cron job scheduler', 'build crontab', 'cron expression maker', 'task scheduler',
      'cron job generator', 'scheduling expression builder',
    ],
  },
}
