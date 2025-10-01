#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const core = require('@actions/core');
const yaml = require('js-yaml');

/**
 * GitHub Action entrypoint for FlowSpec-Trace alignment validation
 * Based on trace-map.js from choreoatlas2025/cli#49
 */

async function run() {
  try {
    // Get inputs
    const flowspecPath = core.getInput('flowspec', { required: true });
    const tracePath = core.getInput('trace', { required: true });
    const threshold = parseFloat(core.getInput('threshold') || '0.90');
    const format = core.getInput('format') || 'json';

    // Validate threshold
    if (threshold < 0 || threshold > 1) {
      throw new Error(`Invalid threshold: ${threshold}. Must be between 0.0 and 1.0`);
    }

    // Read and parse files
    const flowData = yaml.load(fs.readFileSync(path.resolve(flowspecPath), 'utf8'));
    const traceData = JSON.parse(fs.readFileSync(path.resolve(tracePath), 'utf8'));

    // Extract expected steps from FlowSpec
    const expectedSteps = flowData.flow.map(step => {
      const [service, operation] = step.call.split('.');
      return `${service}.${operation}`;
    });

    // Extract actual steps from trace
    const actualSteps = traceData.steps.map(step =>
      `${step.service}.${step.operation}`
    );

    const expectedSet = new Set(expectedSteps);
    const actualSet = new Set(actualSteps);

    // Calculate alignment
    let hits = 0;
    expectedSteps.forEach(step => {
      if (actualSet.has(step)) hits++;
    });

    const matchRate = expectedSteps.length > 0 ? hits / expectedSteps.length : 1;
    const passed = matchRate >= threshold;

    // Find missing and extra steps
    const missing = expectedSteps.filter(step => !actualSet.has(step));
    const extra = actualSteps.filter(step => !expectedSet.has(step));

    const report = {
      matchRate: Number(matchRate.toFixed(2)),
      threshold: threshold,
      passed: passed,
      summary: {
        expected: expectedSteps.length,
        actual: actualSteps.length,
        matched: hits
      },
      missing: missing,
      extra: extra
    };

    // Set outputs for GitHub Actions
    core.setOutput('matchRate', report.matchRate);
    core.setOutput('missing_count', missing.length);
    core.setOutput('passed', report.passed);

    // Output result based on format
    if (format === 'text') {
      console.log(`\n🔍 Atlas Proof Report`);
      console.log(`${'='.repeat(50)}`);
      console.log(`Match Rate: ${(report.matchRate * 100).toFixed(0)}% (threshold: ${(threshold * 100).toFixed(0)}%)`);
      console.log(`Expected: ${report.summary.expected} | Actual: ${report.summary.actual} | Matched: ${report.summary.matched}`);

      if (missing.length > 0) {
        console.log(`\n❌ Missing Steps (${missing.length}):`);
        missing.forEach(step => console.log(`   - ${step}`));
      }

      if (extra.length > 0) {
        console.log(`\n➕ Extra Steps (${extra.length}):`);
        extra.forEach(step => console.log(`   - ${step}`));
      }

      console.log(`\n${report.passed ? '✅ PASSED' : '❌ FAILED'}`);
      console.log(`${'='.repeat(50)}\n`);
    } else {
      console.log(JSON.stringify(report, null, 2));
    }

    // Exit with appropriate code
    if (!report.passed) {
      core.setFailed(`Validation failed: ${(report.matchRate * 100).toFixed(0)}% < ${(threshold * 100).toFixed(0)}%`);
    }

  } catch (error) {
    core.setFailed(`Action failed: ${error.message}`);
  }
}

run();
