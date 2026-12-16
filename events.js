// Islamic holidays and special days
const getIslamicEvents = (hijriDate) => {
    const events = [];
    const { month, day } = hijriDate;

    // Muharram events
    if (month === 0) {
        if (day === 1) events.push('Islamic New Year');
        if (day === 10) events.push('Day of Ashura');
    }

    // Rabi' al-Awwal events
    if (month === 2) {
        if (day === 12) events.push('Mawlid al-Nabi (Prophet\'s Birthday)');
    }

    // Rajab events
    if (month === 6) {
        if (day === 27) events.push('Isra and Mi\'raj');
    }

    // Sha'ban events
    if (month === 7) {
        if (day === 15) events.push('Laylat al-Bara\'at');
    }

    // Ramadan events
    if (month === 8) {
        if (day === 1) events.push('Start of Ramadan');
        if (day >= 21 && day % 2 === 1) events.push('Laylat al-Qadr (possible)');
    }

    // Shawwal events
    if (month === 9) {
        if (day === 1) events.push('Eid al-Fitr');
    }

    // Dhu al-Hijjah events
    if (month === 11) {
        if (day === 8) events.push('Start of Hajj');
        if (day === 9) events.push('Day of Arafah');
        if (day === 10) events.push('Eid al-Adha');
        if (day >= 8 && day <= 13) events.push('Hajj Season');
        if (day >= 1 && day <= 10) events.push('First Ten Days of Dhul-Hijjah (Blessed Days)');
    }

    return events;
};

// Gregorian holidays
const getGregorianEvents = (date) => {
    const events = [];
    const month = date.getMonth();
    const day = date.getDate();

    // Fixed holidays
    if (month === 0 && day === 1) events.push('New Year\'s Day');
    if (month === 1 && day === 14) events.push('Valentine\'s Day');
    if (month === 6 && day === 4) events.push('Independence Day (US)');
    if (month === 9 && day === 31) events.push('Halloween');
    if (month === 11 && day === 25) events.push('Christmas Day');

    return events;
};
