<?php

use Illuminate\Support\Facades\Schema;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Migrations\Migration;

return new class () extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->double('yearly_price')->nullable()->after('price');
        });

        Schema::table('servers', function (Blueprint $table) {
            $table->string('billing_cycle', 16)->default('monthly')->after('renewal_date');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('yearly_price');
        });

        Schema::table('servers', function (Blueprint $table) {
            $table->dropColumn('billing_cycle');
        });
    }
};
