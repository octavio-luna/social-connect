// This file is a placeholder to prevent build errors.
// It creates a valid, but intentionally inactive, API route.
import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ message: 'Not implemented' }, { status: 501 });
}

export async function POST() {
  return NextResponse.json({ message: 'Not implemented' }, { status: 501 });
}

export async function PUT() {
  return NextResponse.json({ message: 'Not implemented' }, { status: 501 });
}

export async function DELETE() {
  return NextResponse.json({ message: 'Not implemented' }, { status: 501 });
}
