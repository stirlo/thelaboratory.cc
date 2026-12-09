/**
 * Six solar phases shared with PrayerTimesLiveActivityLab.
 * Sunrise is displayed as a boundary even though it is not one of the five prayers.
 */
export const PHASES = [
    { id: "fajr", prayerName: "Fajr", phaseName: "Dawn", shortMark: "FA" },
    { id: "sunrise", prayerName: "Sunrise", phaseName: "Sunrise", shortMark: "SR" },
    { id: "dhuhr", prayerName: "Dhuhr", phaseName: "Noon", shortMark: "DH" },
    { id: "asr", prayerName: "Asr", phaseName: "Afternoon", shortMark: "AS" },
    { id: "maghrib", prayerName: "Maghrib", phaseName: "Sunset", shortMark: "MG" },
    { id: "isha", prayerName: "Isha", phaseName: "Night", shortMark: "IS" },
];

/** Sky colour keyframes transcribed from the native Prayer Times Lab. */
export const SKY_KEYFRAMES = {
    fajr: ["#182554", "#6F75B8", "#E68A62"],
    sunrise: ["#E68A62", "#F5C982", "#71B8D2"],
    dhuhr: ["#71B8D2", "#78BBD3", "#5C8FAF"],
    asr: ["#5C8FAF", "#D5A464", "#F19A67"],
    maghrib: ["#F19A67", "#B54E5E", "#392557"],
    isha: ["#392557", "#080C20", "#182554"],
};

/** Turn an ISO civil date into validated numeric components. */
export function parseCivilDate(dateISO) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO);
    if (!match) throw new Error("Choose a valid civil date.");
    const [, year, month, day] = match.map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
        throw new Error("Choose a valid civil date.");
    }
    return { year, month, day };
}

/** Return YYYY-MM-DD for an instant in an IANA time zone. */
export function civilDateInTimeZone(date, timeZone) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
}

/** Add whole days without allowing local browser DST rules to alter the civil date. */
export function addCivilDays(dateISO, count) {
    const { year, month, day } = parseCivilDate(dateISO);
    const shifted = new Date(Date.UTC(year, month - 1, day + count));
    return [shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate()]
        .map((value, index) => String(value).padStart(index === 0 ? 4 : 2, "0"))
        .join("-");
}

/** Validate an IANA identifier using the browser's own time-zone database. */
export function isValidTimeZone(timeZone) {
    try {
        new Intl.DateTimeFormat("en", { timeZone }).format();
        return true;
    } catch {
        return false;
    }
}

/** Calculate the target zone's UTC offset at one instant, including DST. */
export function timeZoneOffsetMinutes(timeZone, instant) {
    const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    });
    const parts = Object.fromEntries(formatter.formatToParts(instant).map((part) => [part.type, part.value]));
    const representedAsUTC = Date.UTC(
        Number(parts.year),
        Number(parts.month) - 1,
        Number(parts.day),
        Number(parts.hour),
        Number(parts.minute),
        Number(parts.second),
    );
    return Math.round((representedAsUTC - instant.getTime()) / 60_000);
}

/** Convert a target-zone civil time into a real UTC instant with one DST correction pass. */
export function instantForLocalMinutes(dateISO, localMinutes, timeZone) {
    const { year, month, day } = parseCivilDate(dateISO);
    const roundedMinutes = Math.round(localMinutes);
    const localEpoch = Date.UTC(year, month - 1, day, 0, roundedMinutes);
    let offset = timeZoneOffsetMinutes(timeZone, new Date(localEpoch));
    let instant = new Date(localEpoch - offset * 60_000);
    const correctedOffset = timeZoneOffsetMinutes(timeZone, instant);
    if (correctedOffset !== offset) {
        offset = correctedOffset;
        instant = new Date(localEpoch - offset * 60_000);
    }
    return new Date(Math.round(instant.getTime() / 60_000) * 60_000);
}

/**
 * Calculate the Lab schedule for one target civil date.
 * The seasonal Fajr/Isha offsets and RH9 Asr match SolarPrayerCalculator.swift.
 */
export function calculateSchedule({ dateISO, latitude, longitude, altitudeMetres = 0, timeZone }) {
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
        || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        throw new Error("Latitude must be between −90° and 90°, and longitude between −180° and 180°.");
    }
    if (!isValidTimeZone(timeZone)) throw new Error("Enter a valid IANA time zone, such as Australia/Melbourne.");

    const { year, month, day } = parseCivilDate(dateISO);
    const dayOfYear = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86_400_000);
    const daysInYear = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000;
    const gamma = (2 * Math.PI / daysInYear) * (dayOfYear - 1);
    const equationOfTimeMinutes = 229.18 * (
        0.000075
        + 0.001868 * Math.cos(gamma)
        - 0.032077 * Math.sin(gamma)
        - 0.014615 * Math.cos(2 * gamma)
        - 0.040849 * Math.sin(2 * gamma)
    );
    const declination = 0.006918
        - 0.399912 * Math.cos(gamma)
        + 0.070257 * Math.sin(gamma)
        - 0.006758 * Math.cos(2 * gamma)
        + 0.000907 * Math.sin(2 * gamma)
        - 0.002697 * Math.cos(3 * gamma)
        + 0.00148 * Math.sin(3 * gamma);

    const latitudeRadians = latitude * Math.PI / 180;
    const safeAltitude = Math.max(0, Number.isFinite(altitudeMetres) ? altitudeMetres : 0);
    const zenithRadians = (90.833 + 0.0347 * Math.sqrt(safeAltitude)) * Math.PI / 180;
    const denominator = Math.cos(latitudeRadians) * Math.cos(declination);
    const cosineHourAngle = Math.cos(zenithRadians) / denominator
        - Math.tan(latitudeRadians) * Math.tan(declination);
    if (!Number.isFinite(cosineHourAngle) || cosineHourAngle < -1 || cosineHourAngle > 1) {
        throw new Error("Sunrise or sunset is unavailable for this location and date.");
    }

    const localNoonGuess = new Date(Date.UTC(year, month - 1, day, 12));
    const timeZoneHours = timeZoneOffsetMinutes(timeZone, localNoonGuess) / 60;
    const hourAngleHours = Math.acos(cosineHourAngle) * 180 / Math.PI / 15;
    const solarNoonHour = 12 - longitude / 15 + timeZoneHours - equationOfTimeMinutes / 60;
    const sunriseHour = solarNoonHour - hourAngleHours;
    const sunsetHour = solarNoonHour + hourAngleHours;
    const daylightHours = sunsetHour - sunriseHour;
    const relativeHourMinutes = daylightHours * 5;
    const seasonalDeviation = daylightHours - 12;
    const dawnOffsetMinutes = 87.998 + 2.919 * seasonalDeviation + 2.459 * seasonalDeviation ** 2;
    const nightOffsetMinutes = 82.855 + 2.523 * seasonalDeviation + 2.258 * seasonalDeviation ** 2;

    const localMinutes = {
        fajr: sunriseHour * 60 - dawnOffsetMinutes,
        sunrise: sunriseHour * 60,
        dhuhr: solarNoonHour * 60,
        asr: solarNoonHour * 60 + 3 * relativeHourMinutes,
        maghrib: sunsetHour * 60,
        isha: sunsetHour * 60 + nightOffsetMinutes,
    };
    const moments = PHASES.map((phase) => ({
        ...phase,
        localMinutes: Math.round(localMinutes[phase.id]),
        date: instantForLocalMinutes(dateISO, localMinutes[phase.id], timeZone),
    }));

    return {
        dateISO,
        latitude,
        longitude,
        altitudeMetres: safeAltitude,
        timeZone,
        sunrise: moments.find((moment) => moment.id === "sunrise").date,
        sunset: moments.find((moment) => moment.id === "maghrib").date,
        relativeHourMinutes,
        daylightHours,
        moments,
    };
}

/** Include adjacent days so the current/next phase remains correct across midnight. */
export function calculateContext(options, referenceDate = new Date()) {
    const schedules = [-1, 0, 1].map((offset) => calculateSchedule({
        ...options,
        dateISO: addCivilDays(options.dateISO, offset),
    }));
    const moments = schedules.flatMap((schedule) => schedule.moments).sort((left, right) => left.date - right.date);
    const currentIndex = moments.findLastIndex((moment) => moment.date <= referenceDate);
    if (currentIndex < 0 || currentIndex + 2 >= moments.length) {
        throw new Error("The current prayer period could not be determined.");
    }
    return {
        schedule: schedules[1],
        current: moments[currentIndex],
        next: moments[currentIndex + 1],
        following: moments[currentIndex + 2],
    };
}

/** Format a schedule instant in the target location rather than the browser location. */
export function formatTime(date, timeZone, options = {}) {
    return new Intl.DateTimeFormat(undefined, {
        timeZone,
        hour: "numeric",
        minute: "2-digit",
        ...options,
    }).format(date);
}

/** Format a civil date with enough context for remote-location checks. */
export function formatDate(date, timeZone) {
    return new Intl.DateTimeFormat(undefined, {
        timeZone,
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    }).format(date);
}

/** Convert a six-digit hex colour to numeric RGB components. */
export function rgbFromHex(hex) {
    const value = Number.parseInt(hex.replace("#", ""), 16);
    return { red: (value >> 16) & 255, green: (value >> 8) & 255, blue: value & 255 };
}

/** Mix two colours without importing a rendering dependency. */
export function mixRGB(left, right, amount) {
    const progress = Math.min(Math.max(amount, 0), 1);
    return {
        red: Math.round(left.red + (right.red - left.red) * progress),
        green: Math.round(left.green + (right.green - left.green) * progress),
        blue: Math.round(left.blue + (right.blue - left.blue) * progress),
    };
}

/** Sample the native app's three-keyframe sky at any phase progress. */
export function sampleSky(phaseID, rawProgress) {
    const keyframes = SKY_KEYFRAMES[phaseID].map(rgbFromHex);
    const progress = Math.min(Math.max(rawProgress, 0), 1);
    const scaled = progress * (keyframes.length - 1);
    const lower = Math.min(Math.floor(scaled), keyframes.length - 2);
    return mixRGB(keyframes[lower], keyframes[lower + 1], scaled - lower);
}

/** Convert RGB components to a CSS colour string. */
export function cssRGB(colour) {
    return `rgb(${colour.red} ${colour.green} ${colour.blue})`;
}

/** Use standard relative luminance weights to pick readable foreground ink. */
export function usesDarkText(colour) {
    return (0.2126 * colour.red + 0.7152 * colour.green + 0.0722 * colour.blue) / 255 > 0.56;
}
