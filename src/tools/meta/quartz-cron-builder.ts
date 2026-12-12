import { lazy } from 'react'
import { ToolMeta } from '../tool-meta'

export const QUARTZ_CRON_BUILDER_META: ToolMeta = {
  slug: 'quartz-cron-builder',
  name: 'Quartz.NET Cron Expression Builder',
  category: 'data-tools',
  tag: 'Quartz Cron',
  icon: 'Hourglass',
  description: 'Build, validate and explain Quartz and Quartz.NET cron expressions with seconds, L, W and #, and preview the next 10 run times.',
  keywords: ['quartz', 'quartz.net', 'cron', 'cron trigger', 'cronschedule', 'seconds', 'scheduler', 'hangfire', 'spring', 'c#', '.net'],
  status: 'stable',
  isNew: true,
  complexity: 'moderate',
  toolComponent: lazy(() => import('../../components/tools/data-tools/QuartzCronBuilder')),
  about: {
    summary:
      'The Quartz.NET Cron Expression Builder checks a 6 or 7 field Quartz cron expression, explains it in plain English and lists the next 10 times it fires. Edit the whole expression or one field at a time, and see the Unix cron equivalent when there is one.',
    useCases: [
      'Writing the schedule for a Quartz.NET CronTrigger or WithCronSchedule() call in an ASP.NET Core app.',
      'Checking a Java Quartz or Spring @Scheduled cron string before deploying it.',
      'Explaining an existing trigger such as 0 0 12 ? * 6#3 to a teammate.',
      'Finding out why a Quartz expression is rejected, for example a missing ? in the day fields.',
    ],
    features: [
      'Validates all seven fields: seconds, minutes, hours, day of month, month, day of week and the optional year.',
      'Supports the Quartz special characters ?, L, L-n, W, LW, nL and n#k, plus month and weekday names.',
      'Explains the schedule in plain English and lists the next 10 runs in UTC or your local time zone.',
      'Shows the matching 5-field Unix cron expression, or says why the schedule cannot be written in Unix cron.',
    ],
    tip: 'Quartz requires ? in exactly one of the two day fields. If you set a day of week, put ? in day of month, and the other way round.',
  },
  seo: {
    title: 'Quartz.NET Cron Builder: Free Online Quartz Cron Tool | ToolBox4Devs',
    description:
      'Build and explain Quartz.NET cron expressions with seconds, ?, L, W and #. See the next 10 run times, the Unix cron equivalent and errors field by field.',
  },
  guide: {
    sections: [
      {
        heading: 'What is a Quartz cron expression?',
        paragraphs: [
          'Quartz (the Java scheduler) and its port Quartz.NET use a cron format with more fields than Unix crontab. An expression has six required fields, **seconds minutes hours day-of-month month day-of-week**, and an optional seventh field for the year (1970 to 2099). Because the first field is seconds, `0 30 9 ? * MON-FRI` means 09:30:00 on weekdays, while the same five Unix fields would be read very differently.',
          'Quartz also adds special characters that standard cron lacks. `L` means the last day of the month (or, as `6L`, the last Friday), `W` picks the nearest weekday to a date, `LW` is the last weekday of the month and `#` selects the n-th weekday, so `6#3` is the third Friday. Days of the week run from 1 (Sunday) to 7 (Saturday), not 0 to 6. If you have a Unix expression to translate, use the [Cron Unix ⇄ Quartz Converter](/cron-unix-quartz-converter); for plain 5-field crontab lines, the [Cron Expression Parser](/cron-parser) explains them.',
        ],
        table: {
          head: ['Difference', 'Unix cron', 'Quartz / Quartz.NET'],
          rows: [
            ['Fields', '5: minute to day of week', '6 or 7: seconds first, optional year last'],
            ['Sunday', '0 (or 7)', '1; Saturday is 7'],
            ['Both day fields set', 'Runs when either matches', 'Not allowed: one of them must be ?'],
            ['Extras', 'Macros such as @daily', 'L, W, LW, # and a year field'],
          ],
        },
      },
    ],
    steps: [
      { name: 'Enter or pick an expression', text: 'Type a Quartz expression or click a preset such as "Weekdays at 09:30" to start from a working schedule.' },
      { name: 'Edit the fields', text: 'Change any of the seven field boxes. A field with an error turns red and says what is wrong.' },
      { name: 'Read the meaning', text: 'The "What it means" panel describes the schedule in plain English and shows the Unix cron equivalent if one exists.' },
      { name: 'Check the next runs', text: 'The next 10 fire times are listed in UTC; switch to Local to see them in your own time zone, then copy the expression.' },
    ],
    faqs: [
      {
        question: 'Why does Quartz need a question mark in the day fields?',
        answer:
          'Quartz does not let you restrict both day of month and day of week, because the result would be ambiguous. Put ? (no specific value) in the one you do not use: 0 0 12 ? * MON for Mondays, or 0 0 12 15 * ? for the 15th.',
      },
      {
        question: 'How is Quartz cron different from Unix cron?',
        answer:
          'Quartz adds a seconds field at the start and an optional year at the end, numbers Sunday as 1 instead of 0, requires ? in one day field, and supports L, W and #. A 5-field Unix expression is not valid in Quartz without conversion.',
      },
      {
        question: 'What does 6#3 or 6L mean in the day of week field?',
        answer: '6 is Friday in Quartz. 6#3 means the third Friday of the month, and 6L means the last Friday of the month.',
      },
      {
        question: 'Does this tool work for Quartz.NET, Java Quartz and Spring?',
        answer:
          'It follows the Quartz CronExpression rules used by Java Quartz and Quartz.NET. Spring\'s @Scheduled also uses six fields starting with seconds, but numbers the days of the week 0 to 7 (0 and 7 are Sunday), so weekday numbers differ; names such as MON-FRI mean the same in both.',
      },
      {
        question: 'Which time zone are the next runs in?',
        answer:
          'The list shows UTC by default, or your browser\'s local time zone if you switch. Quartz.NET itself uses the time zone set on the trigger (InTimeZone), which defaults to the server\'s local time.',
      },
    ],
    example: {
      title: 'Explain a trigger that runs at noon on the third Friday of each month.',
      input: '0 0 12 ? * 6#3',
      output: 'At 12:00:00, on the 3rd Friday of the month. In 2026 the first runs are 16 January, 20 February and 20 March at 12:00 UTC.',
      inputLabel: 'Quartz expression',
      outputLabel: 'Meaning and next runs',
    },
  },
}
