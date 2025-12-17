#!/usr/bin/env node

/**
 * Web crawler to scrape Stevens Pass December weather data from extremeweatherwatch.com
 */

const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs').promises;

/**
 * Scrape December weather data for a given year
 * @param {number} year - The year to scrape data for
 * @returns {Promise<Object|null>} - Dictionary containing daily high/low temperatures or null if failed
 */
async function scrapeDecemberWeather(year) {
  const url = `https://www.extremeweatherwatch.com/cities/stevens-pass/year-${year}#december`;

  try {
    console.log(`Fetching data for December ${year}...`);
    const response = await axios.get(url, { timeout: 10000 });
    const $ = cheerio.load(response.data);

    const tableTitle = `December ${year} Stevens Pass Weather`;
    let table = null;

    // Find the h5 element with the title
    const h5 = $('h5').filter((i, elem) => {
      return $(elem).text().trim() === tableTitle;
    }).first();

    if (h5.length > 0) {
      // Look for table directly after the h5
      table = h5.next('table');

      // If not found, look for table in any sibling element after the h5
      if (table.length === 0) {
        let nextElem = h5.next();
        while (nextElem.length > 0 && table.length === 0) {
          // Check if this element is a table
          if (nextElem.is('table')) {
            table = nextElem;
            break;
          }
          // Check if this element contains a table
          table = nextElem.find('table').first();
          if (table.length === 0) {
            nextElem = nextElem.next();
          }
        }
      }
    }

    if (!table || table.length === 0) {
      console.log(`  Warning: Could not find weather table for December ${year}`);
      return null;
    }

    // Parse the table
    const dailyData = [];
    const rows = table.find('tr');

    rows.each((i, row) => {
      if (i === 0) return; // Skip header row

      const cols = $(row).find('td, th');
      if (cols.length >= 3) {
        const dayText = $(cols[0]).text().trim();
        const highText = $(cols[1]).text().trim();
        const lowText = $(cols[2]).text().trim();

        // Extract numeric values
        try {
          const dayMatch = dayText.match(/\d+/);
          if (!dayMatch) return;

          const day = parseInt(dayMatch[0]);
          let high = highText.replace(/°|F/g, '').trim();
          let low = lowText.replace(/°|F/g, '').trim();

          // Convert to int if possible, otherwise set to null
          high = high && high !== '-' ? parseInt(high) : null;
          low = low && low !== '-' ? parseInt(low) : null;

          if (!isNaN(day)) {
            dailyData.push({ day, high, low });
          }
        } catch (e) {
          // Skip this row if parsing fails
        }
      }
    });

    if (dailyData.length > 0) {
      console.log(`  Successfully scraped ${dailyData.length} days of data`);
      return {
        year,
        month: 'December',
        data: dailyData
      };
    } else {
      console.log(`  Warning: No data extracted for December ${year}`);
      return null;
    }

  } catch (error) {
    console.log(`  Error fetching/parsing data for ${year}: ${error.message}`);
    return null;
  }
}

/**
 * Main function to scrape data for years 2010-2025 in parallel
 */
async function main() {
  const startYear = 2010;
  const endYear = 2025;

  console.log(`Starting to scrape December weather data from ${startYear} to ${endYear} (in parallel)...\n`);

  // Create an array of years to scrape
  const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);

  // Run all scraping operations in parallel
  const results = await Promise.all(years.map(year => scrapeDecemberWeather(year)));

  // Filter out null results (failed scrapes) while maintaining order
  const allData = results.filter(data => data !== null);

  // Save to JSON file
  const outputFile = 'december.json';
  await fs.writeFile(outputFile, JSON.stringify(allData, null, 2), 'utf-8');

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Scraping complete!`);
  console.log(`Total years scraped: ${allData.length} out of ${years.length}`);
  console.log(`Data saved to: ${outputFile}`);
  console.log(`${'='.repeat(60)}`);
}

// Run the main function
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
