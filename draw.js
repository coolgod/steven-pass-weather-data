#!/usr/bin/env node

/**
 * Draw a line chart of December high/low temperatures from december.json as SVG
 * Shows all days across all years (2010-2025) sequentially with different colors per year
 * Annotates dates on the x-axis
 */

const fs = require('fs').promises;

/**
 * Generate colors for each year using HSL
 * @param {number} index - Index of the year
 * @param {number} total - Total number of years
 * @returns {string} HSL color string
 */
function generateColor(index, total) {
  const hue = (index / total) * 360;
  return `hsl(${hue}, 70%, 50%)`;
}

/**
 * Convert Fahrenheit to Celsius
 * @param {number} fahrenheit - Temperature in Fahrenheit
 * @returns {number} Temperature in Celsius
 */
function fahrenheitToCelsius(fahrenheit) {
  return (fahrenheit - 32) * 5 / 9;
}

/**
 * Create SVG path from data points
 * @param {Array} data - Array of {x, y} objects
 * @returns {string} SVG path string
 */
function createPath(data) {
  if (data.length === 0) return '';

  const pathCommands = data.map((d, i) => {
    return `${i === 0 ? 'M' : 'L'} ${d.x},${d.y}`;
  });

  return pathCommands.join(' ');
}

/**
 * Main function to generate the SVG chart
 */
async function main() {
  try {
    console.log('Reading december.json...');
    const data = await fs.readFile('december.json', 'utf-8');
    const weatherData = JSON.parse(data);

    if (!weatherData || weatherData.length === 0) {
      console.error('No data found in december.json');
      process.exit(1);
    }

    console.log(`Processing data for ${weatherData.length} years...`);

    // Calculate total data points and organize by year
    const yearSegments = [];
    const allDataPoints = [];
    let globalIndex = 0;

    weatherData.forEach((yearData, yearIndex) => {
      const highs = [];
      const lows = [];

      yearData.data.forEach(d => {
        const dataPoint = {
          index: globalIndex,
          year: yearData.year,
          day: d.day,
          high: d.high,
          low: d.low
        };

        allDataPoints.push(dataPoint);

        if (d.high !== null) {
          highs.push({ index: globalIndex, temp: fahrenheitToCelsius(d.high) });
        }
        if (d.low !== null) {
          lows.push({ index: globalIndex, temp: fahrenheitToCelsius(d.low) });
        }
        globalIndex++;
      });

      yearSegments.push({
        year: yearData.year,
        yearIndex,
        highs,
        lows,
        color: generateColor(yearIndex, weatherData.length)
      });
    });

    const totalDataPoints = globalIndex;
    console.log(`Total data points: ${totalDataPoints}`);

    // Canvas dimensions - make it wide to accommodate date labels
    const width = 4800; // Much wider for date labels
    const height = 1080;
    const padding = 80;
    const legendWidth = 250;
    const chartWidth = width - padding * 2 - legendWidth;
    const chartHeight = height - padding * 2;

    // Find min/max temperatures for scaling
    let minTemp = Infinity;
    let maxTemp = -Infinity;

    yearSegments.forEach(segment => {
      segment.highs.forEach(d => {
        maxTemp = Math.max(maxTemp, d.temp);
      });
      segment.lows.forEach(d => {
        minTemp = Math.min(minTemp, d.temp);
      });
    });

    // Add some padding to the temp range
    const tempRange = maxTemp - minTemp;
    minTemp = Math.floor(minTemp - tempRange * 0.1);
    maxTemp = Math.ceil(maxTemp + tempRange * 0.1);

    // Coordinate conversion functions
    const xScale = (index) => padding + (index / (totalDataPoints - 1)) * chartWidth;
    const yScale = (temp) => padding + chartHeight - ((temp - minTemp) / (maxTemp - minTemp)) * chartHeight;

    // Start building SVG
    let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <!-- Background -->
  <rect width="${width}" height="${height}" fill="white"/>

  <!-- Title -->
  <text x="${width / 2}" y="40" text-anchor="middle" font-size="28" font-weight="bold" font-family="Arial">
    Stevens Pass December Weather (2010-2025)
  </text>

  <!-- Axes -->
  <line x1="${padding}" y1="${padding}" x2="${padding}" y2="${padding + chartHeight}" stroke="#333" stroke-width="2"/>
  <line x1="${padding}" y1="${padding + chartHeight}" x2="${padding + chartWidth}" y2="${padding + chartHeight}" stroke="#333" stroke-width="2"/>

  <!-- Grid lines and X-axis labels -->
`;

    // X-axis labels - show dates at intervals
    allDataPoints.forEach((dataPoint, i) => {
      const x = xScale(dataPoint.index);

      // Show labels for days 1, 10, 20 of each month
      if (dataPoint.day === 1 || dataPoint.day === 10 || dataPoint.day === 20) {
        // Draw vertical grid line
        svg += `  <line x1="${x}" y1="${padding}" x2="${x}" y2="${padding + chartHeight}" stroke="#e8e8e8" stroke-width="1"/>\n`;

        // Draw date label
        svg += `  <text x="${x}" y="${padding + chartHeight + 15}" text-anchor="middle" font-size="8" font-family="Arial">Dec ${dataPoint.day}</text>\n`;

        // Draw year label for first occurrence
        if (dataPoint.day === 1) {
          svg += `  <text x="${x}" y="${padding + chartHeight + 28}" text-anchor="middle" font-size="9" font-weight="bold" font-family="Arial">${dataPoint.year}</text>\n`;
        }
      }

      // Draw stronger grid line at year boundary (day 1)
      if (dataPoint.day === 1 && i > 0) {
        svg += `  <line x1="${x}" y1="${padding}" x2="${x}" y2="${padding + chartHeight}" stroke="#c0c0c0" stroke-width="2"/>\n`;
      }
    });

    // X-axis title
    svg += `  <text x="${padding + chartWidth / 2}" y="${padding + chartHeight + 55}" text-anchor="middle" font-size="14" font-weight="bold" font-family="Arial">Date (December 2010-2025)</text>\n`;

    // Y-axis (temperature)
    const tempStep = Math.ceil((maxTemp - minTemp) / 10);
    for (let temp = minTemp; temp <= maxTemp; temp += tempStep) {
      const y = yScale(temp);
      svg += `  <line x1="${padding}" y1="${y}" x2="${padding + chartWidth}" y2="${y}" stroke="#e0e0e0" stroke-width="1"/>\n`;
      svg += `  <text x="${padding - 10}" y="${y + 4}" text-anchor="end" font-size="12" font-family="Arial">${Math.round(temp)}°C</text>\n`;
    }

    // Y-axis title
    svg += `  <text x="20" y="${padding + chartHeight / 2}" text-anchor="middle" font-size="14" font-weight="bold" font-family="Arial" transform="rotate(-90, 20, ${padding + chartHeight / 2})">Temperature (°C)</text>\n`;

    // Draw data lines by year
    svg += `\n  <!-- Data lines -->\n`;

    yearSegments.forEach(segment => {
      // Convert to SVG coordinates
      const highPoints = segment.highs.map(d => ({ x: xScale(d.index), y: yScale(d.temp) }));
      const lowPoints = segment.lows.map(d => ({ x: xScale(d.index), y: yScale(d.temp) }));

      // Draw high temperatures (solid line)
      if (highPoints.length > 0) {
        const highPath = createPath(highPoints);
        svg += `  <path d="${highPath}" fill="none" stroke="${segment.color}" stroke-width="2"/>\n`;
      }

      // Draw low temperatures (dashed line)
      if (lowPoints.length > 0) {
        const lowPath = createPath(lowPoints);
        svg += `  <path d="${lowPath}" fill="none" stroke="${segment.color}" stroke-width="2" stroke-dasharray="5,5"/>\n`;
      }
    });

    // Draw legend
    svg += `\n  <!-- Legend -->\n`;
    const legendX = padding + chartWidth + 20;
    let legendY = padding + 20;

    svg += `  <text x="${legendX}" y="${legendY}" font-size="14" font-weight="bold" font-family="Arial">Legend</text>\n`;
    legendY += 20;

    // Add note about solid/dashed lines
    svg += `  <text x="${legendX}" y="${legendY}" font-size="10" font-family="Arial" fill="#666">Solid: High</text>\n`;
    legendY += 12;
    svg += `  <text x="${legendX}" y="${legendY}" font-size="10" font-family="Arial" fill="#666">Dashed: Low</text>\n`;
    legendY += 20;

    yearSegments.forEach((segment, index) => {
      // Show color sample
      svg += `  <line x1="${legendX}" y1="${legendY}" x2="${legendX + 30}" y2="${legendY}" stroke="${segment.color}" stroke-width="3"/>\n`;
      svg += `  <text x="${legendX + 35}" y="${legendY + 4}" font-size="11" font-family="Arial">${segment.year}</text>\n`;
      legendY += 18;
    });

    svg += `</svg>`;

    // Save to file
    console.log('Generating chart...');
    const outputFile = 'december.svg';
    await fs.writeFile(outputFile, svg, 'utf-8');

    console.log(`\n${'='.repeat(60)}`);
    console.log(`Chart generated successfully!`);
    console.log(`Output file: ${outputFile}`);
    console.log(`Dimensions: ${width}x${height}`);
    console.log(`Temperature range: ${Math.round(minTemp)}°C to ${Math.round(maxTemp)}°C`);
    console.log(`Total data points: ${totalDataPoints}`);
    console.log(`${'='.repeat(60)}`);

  } catch (error) {
    console.error('Error generating chart:', error);
    process.exit(1);
  }
}

main();
